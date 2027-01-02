using UnityEngine;

// Builds the island from island.json. Positions in meters, x east, z north, height is the top.
public class Island : MonoBehaviour
{
    [System.Serializable] public class Place { public string name; public float x, z, height; }
    [System.Serializable] public class Layout { public float width, depth; public Place[] places; }

    public TextAsset file;

    void Start()
    {
        var layout = JsonUtility.FromJson<Layout>(file.text);
        Box("Ground", 0, 0, 1, layout.width, layout.depth, 0);
        foreach (Place p in layout.places) Box(p.name, p.x, p.z, p.height, 6, 6, p.height);
    }

    static void Box(string name, float x, float z, float height, float width, float depth,
        float top)
    {
        var cube = GameObject.CreatePrimitive(PrimitiveType.Cube);
        cube.name = name;
        cube.transform.localScale = new Vector3(width, height, depth);
        cube.transform.position = new Vector3(x, top - height / 2, z);
    }
}
