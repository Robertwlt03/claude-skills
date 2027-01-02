using System.Collections;
using System.IO;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.LowLevel;
using UnityEngine.TestTools;

namespace Game.Tests
{
    /// <summary>
    /// Presses keys on a keyboard of its own. The path is the same as for a person: device, named
    /// action, rules. Nothing calls the rules directly.
    /// </summary>
    public sealed class RealInputTests
    {
        private const int FrameLimit = 300;

        private Keyboard keyboard;
        private GameObject holder;
        private GameRoot root;
        private string folder;
        private InputSettings.EditorInputBehaviorInPlayMode routing;
        private InputSettings.BackgroundBehavior background;

        [SetUp]
        public void StartGame()
        {
            // An editor without focus would otherwise swallow the keys.
            routing = InputSystem.settings.editorInputBehaviorInPlayMode;
            background = InputSystem.settings.backgroundBehavior;
            InputSystem.settings.editorInputBehaviorInPlayMode =
                InputSettings.EditorInputBehaviorInPlayMode.AllDeviceInputAlwaysGoesToGameView;
            InputSystem.settings.backgroundBehavior = InputSettings.BackgroundBehavior.IgnoreFocus;

            Time.captureDeltaTime = 1f / 60f;
            keyboard = InputSystem.AddDevice<Keyboard>();
            folder = Path.Combine(Path.GetTempPath(), Path.GetRandomFileName());
            holder = new GameObject("Game");
            holder.SetActive(false);
            root = holder.AddComponent<GameRoot>();
            root.SaveFolder = folder;
            holder.SetActive(true);
        }

        [TearDown]
        public void EndGame()
        {
            Object.DestroyImmediate(holder);
            InputSystem.RemoveDevice(keyboard);
            Time.captureDeltaTime = 0f;
            InputSystem.settings.editorInputBehaviorInPlayMode = routing;
            InputSystem.settings.backgroundBehavior = background;
            if (Directory.Exists(folder))
            {
                Directory.Delete(folder, true);
            }
        }

        [UnityTest]
        public IEnumerator HoldingDMovesRightAndLettingGoStops()
        {
            double before = root.Rules.PlayerX;
            Hold(Key.D);
            yield return Frames(20);
            Assert.That(root.Rules.PlayerX, Is.GreaterThan(before + 1), "D was held");

            Hold();
            yield return Frames(2);
            double released = root.Rules.PlayerX;
            yield return Frames(20);
            Assert.That(root.Rules.PlayerX, Is.EqualTo(released), "no key was held");
        }

        [UnityTest]
        public IEnumerator RStartsTheSameGameAgain()
        {
            Hold(Key.A);
            yield return Frames(20);
            Assert.That(root.Rules.Tick, Is.GreaterThan(0));

            Hold(Key.R);
            for (int i = 0; i < FrameLimit && root.Rules.Tick > 0; i++)
            {
                yield return null;
            }

            Assert.That(root.Rules.Fingerprint(), Is.EqualTo(root.FreshFingerprint));
        }

        private void Hold(params Key[] keys)
        {
            InputSystem.QueueStateEvent(keyboard, new KeyboardState(keys));
        }

        private static IEnumerator Frames(int count)
        {
            for (int i = 0; i < count; i++)
            {
                yield return null;
            }
        }
    }
}
