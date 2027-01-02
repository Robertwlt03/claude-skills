using Game.Core;
using UnityEngine;

namespace Game
{
    /// <summary>
    /// The numbers as a file a person can edit. Never keep the state of a round in here: changes
    /// made while playing in the editor stay in the file.
    /// </summary>
    [CreateAssetMenu(menuName = "Game/Tuning")]
    public sealed class GameTuning : ScriptableObject
    {
        [SerializeField] private RulesTuning rules = new RulesTuning();

        public RulesTuning Rules => rules;
    }
}
