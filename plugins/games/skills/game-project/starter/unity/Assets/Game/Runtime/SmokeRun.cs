using System;
using System.Globalization;
using UnityEngine;

namespace Game
{
    /// <summary>
    /// Proof that the exported game starts: with "-smoke 60" it runs for 60 seconds, writes one
    /// result line into the player log and ends with code 0 or 1. It saves at the end, so that a
    /// second start has a file to read. Without the argument it does nothing.
    /// </summary>
    public sealed class SmokeRun : MonoBehaviour
    {
        private float end;
        private int errors;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        private static void StartIfAsked()
        {
            string[] arguments = Environment.GetCommandLineArgs();
            int at = Array.IndexOf(arguments, "-smoke");
            if (at < 0 || at + 1 >= arguments.Length || !float.TryParse(
                    arguments[at + 1], NumberStyles.Float, CultureInfo.InvariantCulture,
                    out float seconds))
            {
                return;
            }

            // Without this a window in the background stands still and the run never ends.
            Application.runInBackground = true;
            var holder = new GameObject(nameof(SmokeRun));
            DontDestroyOnLoad(holder);
            holder.AddComponent<SmokeRun>().end = Time.realtimeSinceStartup + seconds;
            Debug.Log("SMOKE START");
        }

        private void OnEnable()
        {
            Application.logMessageReceived += CountErrors;
        }

        private void OnDisable()
        {
            Application.logMessageReceived -= CountErrors;
        }

        private void CountErrors(string message, string stack, LogType type)
        {
            if (type == LogType.Error || type == LogType.Exception || type == LogType.Assert)
            {
                errors++;
            }
        }

        private void Update()
        {
            if (Time.realtimeSinceStartup < end)
            {
                return;
            }

            GameRoot root = FindAnyObjectByType<GameRoot>();
            try
            {
                if (root != null)
                {
                    root.SaveNow();
                }
            }
            catch (Exception error)
            {
                // Counted below like every other error.
                Debug.LogException(error);
            }

            enabled = false;
            int ticks = root == null ? 0 : root.Rules.Tick;
            bool passed = errors == 0 && ticks > 0;
            Debug.Log($"SMOKE {(passed ? "PASS" : "FAIL")} errors={errors} ticks={ticks}");
            Application.Quit(passed ? 0 : 1);
        }
    }
}
