using System.Collections;
using System.IO;
using NUnit.Framework;
using UnityEditor;
using UnityEngine;
using UnityEngine.TestTools;

namespace Game.Tests
{
    /// <summary>
    /// Static values survive the second Play when the domain is not reloaded, which is the default
    /// of new projects in Unity 6.7. So the game is started twice here. Written out without a
    /// loop, because a counter would be lost where a project still reloads the domain.
    /// </summary>
    public sealed class PlayTwiceTests
    {
        [UnityTest]
        public IEnumerator TheSecondPlayStartsLikeTheFirst()
        {
            yield return new EnterPlayMode(DomainReloads);
            StartAndChange("first start");
            yield return new ExitPlayMode();

            yield return new EnterPlayMode(DomainReloads);
            StartAndChange("second start");
            yield return new ExitPlayMode();
        }

        private static void StartAndChange(string start)
        {
            GameRoot root = StartGame();
            Assert.That(root.Rules.Fingerprint(), Is.EqualTo(root.FreshFingerprint), start);
            root.Rules.Advance(0.25, 1, 1);
            Assert.That(root.Rules.Fingerprint(), Is.Not.EqualTo(root.FreshFingerprint), start);
        }

        private static bool DomainReloads =>
            !EditorSettings.enterPlayModeOptionsEnabled
            || !EditorSettings.enterPlayModeOptions.HasFlag(
                EnterPlayModeOptions.DisableDomainReload);

        private static GameRoot StartGame()
        {
            var holder = new GameObject("Game");
            holder.SetActive(false);
            var root = holder.AddComponent<GameRoot>();
            root.SaveFolder = Path.Combine(Path.GetTempPath(), "unity-starter-play-twice");
            holder.SetActive(true);
            return root;
        }
    }
}
