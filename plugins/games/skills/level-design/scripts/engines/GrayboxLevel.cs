// Builds the gray boxes of a level file as a prefab and reads them back for reach.mjs. A prefab a
// person has changed since is left alone.
//
// Start:  copy into an Editor folder, then
//         Unity -batchmode -quit -projectPath <project> -executeMethod GrayboxLevel.Build
//           -grayboxLevel <level.json> -grayboxPrefab Assets/Levels/<name>.prefab
//         the same with GrayboxLevel.Read and -grayboxBuilt <built.json> instead of the level file
// Needs:  Unity 6, a level file with "engine": "unity". Build writes the prefab and a text file
//         "<name>.made.json" beside it, Read writes the built file. Written from the
//         documentation, not yet run in Unity.

using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEngine;

public static class GrayboxLevel
{
    const float Same = 0.01f; // meters or degrees

    [Serializable] class Box
    {
        public string id;
        public float[] at, size;
        public float yaw;
        public bool tilted;
        public int parts; // components on it and below it, so that added ones are noticed
    }
    [Serializable] class Plan { public string engine; public Box[] nodes; public Box[] blocks; }
    [Serializable] class Built
    {
        public string engine = "unity";
        public Box[] boxes;
        public string[] unread;
    }

    public static void Build()
    {
        string planPath = Argument("-grayboxLevel"), prefabPath = Argument("-grayboxPrefab");
        var plan = JsonUtility.FromJson<Plan>(File.ReadAllText(planPath));
        if (plan.engine != "unity")
            throw new Exception($"{planPath} is not a level file for unity");

        string madePath = Path.ChangeExtension(prefabPath, ".made.json");
        if (File.Exists(prefabPath))
        {
            Built made = File.Exists(madePath)
                ? JsonUtility.FromJson<Built>(File.ReadAllText(madePath)) : null;
            if (made == null || !IsSame(made, Measure(prefabPath)))
                throw new Exception($"{prefabPath} was changed by hand or not made here; "
                    + "build into a new prefab");
        }

        var root = new GameObject(Path.GetFileNameWithoutExtension(prefabPath));
        try
        {
            foreach (Box box in plan.nodes ?? new Box[0]) Add(root.transform, box, box.id);
            Box[] blocks = plan.blocks ?? new Box[0];
            for (int i = 0; i < blocks.Length; i++)
            {
                string id = blocks[i].id;
                Add(root.transform, blocks[i], string.IsNullOrEmpty(id) ? $"block{i}" : id);
            }
            PrefabUtility.SaveAsPrefabAsset(root, prefabPath, out bool saved);
            if (!saved)
                throw new Exception($"{prefabPath}: not saved, its folder must exist below Assets");
            Debug.Log($"graybox: built {root.transform.childCount} boxes");
        }
        finally { UnityEngine.Object.DestroyImmediate(root); }
        File.WriteAllText(madePath, JsonUtility.ToJson(Measure(prefabPath), true));
    }

    public static void Read()
    {
        Built built = Measure(Argument("-grayboxPrefab"));
        File.WriteAllText(Argument("-grayboxBuilt"), JsonUtility.ToJson(built, true));
        Debug.Log($"graybox: read {built.boxes.Length} boxes, {built.unread.Length} not measured");
    }

    static void Add(Transform root, Box box, string id)
    {
        GameObject cube = GameObject.CreatePrimitive(PrimitiveType.Cube); // has a BoxCollider
        cube.name = id;
        cube.transform.SetParent(root, false);
        cube.transform.localScale = new Vector3(box.size[0], box.size[1], box.size[2]);
        float middle = box.at[1] - box.size[1] / 2; // `at` is the top, a cube's pivot its middle
        cube.transform.localPosition = new Vector3(box.at[0], middle, box.at[2]);
        cube.transform.localRotation = Quaternion.Euler(0, box.yaw, 0);
    }

    // The collider counts, not the mesh: it is what the character stands on.
    static Built Measure(string prefabPath)
    {
        GameObject root = PrefabUtility.LoadPrefabContents(prefabPath);
        try
        {
            var boxes = new List<Box>();
            var unread = new List<string>();
            foreach (Transform piece in root.transform)
            {
                Collider[] found = piece.GetComponentsInChildren<Collider>(true);
                if (found.Length != 1 || !(found[0] is BoxCollider collider))
                {
                    unread.Add(piece.name);
                    continue;
                }
                Transform place = collider.transform;
                Vector3 size = Vector3.Scale(collider.size, place.lossyScale);
                size = new Vector3(Mathf.Abs(size.x), Mathf.Abs(size.y), Mathf.Abs(size.z));
                Vector3 top = place.TransformPoint(collider.center) + Vector3.up * size.y / 2;
                boxes.Add(new Box
                {
                    id = piece.name,
                    at = new[] { top.x, top.y, top.z },
                    size = new[] { size.x, size.y, size.z },
                    yaw = place.eulerAngles.y,
                    tilted = Vector3.Dot(place.up, Vector3.up) < 0.9999f,
                    parts = piece.GetComponentsInChildren<Component>(true).Length,
                });
            }
            return new Built { boxes = boxes.ToArray(), unread = unread.ToArray() };
        }
        finally { PrefabUtility.UnloadPrefabContents(root); }
    }

    static bool IsSame(Built made, Built now)
    {
        if (made.boxes.Length != now.boxes.Length || !made.unread.SequenceEqual(now.unread))
            return false;
        return made.boxes.Zip(now.boxes, (a, b) => a.id == b.id && a.tilted == b.tilted
            && a.parts == b.parts
            && Mathf.Abs(Mathf.DeltaAngle(a.yaw, b.yaw)) < Same
            && Close(a.at, b.at) && Close(a.size, b.size)).All(same => same);
    }

    static bool Close(float[] a, float[] b) =>
        a.Zip(b, (x, y) => Mathf.Abs(x - y) < Same).All(near => near);

    static string Argument(string name)
    {
        string[] all = Environment.GetCommandLineArgs();
        int at = Array.IndexOf(all, name);
        if (at < 0 || at + 1 >= all.Length) throw new Exception($"{name} is missing");
        return all[at + 1];
    }
}
