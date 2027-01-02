using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using Object = UnityEngine.Object;

namespace Game.EditorTools
{
    /// <summary>
    /// Builds the first scene, so nobody has to write a scene file by hand. It stops if the scene
    /// already exists.
    /// </summary>
    public static class StartScene
    {
        private const string ScenePath = "Assets/Game/Scenes/Main.unity";
        private const string TuningPath = "Assets/Game/Data/GameTuning.asset";

        [MenuItem("Tools/Game/Create start scene")]
        public static void Create()
        {
            if (File.Exists(ScenePath))
            {
                throw new InvalidOperationException($"{ScenePath} exists already.");
            }

            if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())
            {
                return;
            }

            Directory.CreateDirectory(Path.GetDirectoryName(ScenePath));
            Directory.CreateDirectory(Path.GetDirectoryName(TuningPath));
            AssetDatabase.Refresh();

            var scene = EditorSceneManager.NewScene(
                NewSceneSetup.DefaultGameObjects, NewSceneMode.Single);
            Camera camera = Camera.main;
            camera.orthographic = true;
            camera.orthographicSize = 5f;
            camera.transform.SetPositionAndRotation(new Vector3(0f, 0f, -10f), Quaternion.identity);

            var tuning = AssetDatabase.LoadAssetAtPath<GameTuning>(TuningPath);
            if (tuning == null)
            {
                tuning = ScriptableObject.CreateInstance<GameTuning>();
                AssetDatabase.CreateAsset(tuning, TuningPath);
            }

            var game = new GameObject("Game");
            var root = game.AddComponent<GameRoot>();
            var view = game.AddComponent<GameView>();
            Connect(root, "tuning", tuning);
            Connect(view, "root", root);
            Connect(view, "player", Shape("Player", PrimitiveType.Cube));
            Connect(view, "coin", Shape("Coin", PrimitiveType.Sphere));

            EditorSceneManager.SaveScene(scene, ScenePath);
            AssetDatabase.SaveAssets();
            EditorBuildSettings.scenes = EditorBuildSettings.scenes
                .Where(entry => entry.path != ScenePath)
                .Prepend(new EditorBuildSettingsScene(ScenePath, true))
                .ToArray();
            Debug.Log($"Created {ScenePath}");
        }

        private static Transform Shape(string name, PrimitiveType type)
        {
            GameObject shape = GameObject.CreatePrimitive(type);
            shape.name = name;
            Object.DestroyImmediate(shape.GetComponent<Collider>());
            return shape.transform;
        }

        private static void Connect(Object target, string field, Object value)
        {
            var serialized = new SerializedObject(target);
            SerializedProperty property = serialized.FindProperty(field);
            if (property == null)
            {
                throw new MissingFieldException(target.GetType().Name, field);
            }

            property.objectReferenceValue = value;
            serialized.ApplyModifiedPropertiesWithoutUndo();
        }
    }
}
