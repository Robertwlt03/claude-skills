using System;
using Game.Core;
using UnityEngine;

namespace Game
{
    /// <summary>Connects input, rules and save file. Holds no static values.</summary>
    public sealed class GameRoot : MonoBehaviour
    {
        [SerializeField] private GameTuning tuning;
        [SerializeField] private int seed = 1;

        private GameInput input;
        private SaveStore saves;
        private SaveData data;

        /// <summary>Tests set this on an inactive object, to spare the real save.</summary>
        public string SaveFolder { get; set; }

        public GameRules Rules { get; private set; }
        public int Wins => data.wins;

        /// <summary>What a fresh start with the same numbers looks like.</summary>
        public string FreshFingerprint => new GameRules(tuning.Rules, Seed).Fingerprint();

        private uint Seed => unchecked((uint)seed);

        private void Awake()
        {
            if (tuning == null)
            {
                tuning = ScriptableObject.CreateInstance<GameTuning>();
            }

            saves = new SaveStore(SaveFolder ?? Application.persistentDataPath);
            data = saves.Load(out LoadedFrom from);
            if (from == LoadedFrom.NewerGame)
            {
                Debug.LogWarning("The save file is from a newer version. Nothing will be saved.");
            }

            Rules = new GameRules(tuning.Rules, Seed);
            input = new GameInput();
        }

        private void OnEnable()
        {
            input.Enable();
        }

        private void OnDisable()
        {
            input.Disable();
        }

        private void OnDestroy()
        {
            input?.Dispose();
        }

        private void Update()
        {
            if (input.RestartPressed)
            {
                Rules.Restart(Seed);
                return;
            }

            Phase before = Rules.Phase;
            Vector2 move = input.Move;
            Rules.Advance(Time.deltaTime, move.x, move.y);
            if (before == Phase.Playing && Rules.Phase == Phase.Won)
            {
                data.wins++;
                data.bestSecondsLeft = Math.Max(data.bestSecondsLeft, (float)Rules.SecondsLeft);
                SaveNow();
            }
        }

        /// <summary>Writes the progress as it is. False if a newer game owns the file.</summary>
        public bool SaveNow()
        {
            return saves.Save(data);
        }
    }
}
