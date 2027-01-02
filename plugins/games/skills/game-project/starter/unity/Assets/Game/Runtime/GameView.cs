using Game.Core;
using UnityEngine;

namespace Game
{
    /// <summary>Shows the rules and changes nothing. The game runs without it.</summary>
    public sealed class GameView : MonoBehaviour
    {
        [SerializeField] private GameRoot root;
        [SerializeField] private Transform player;
        [SerializeField] private Transform coin;

        private void LateUpdate()
        {
            GameRules rules = root.Rules;
            player.position = new Vector3((float)rules.PlayerX, (float)rules.PlayerY, 0f);
            coin.position = new Vector3((float)rules.CoinX, (float)rules.CoinY, 0f);
            coin.gameObject.SetActive(rules.Phase == Phase.Playing);
        }

        // Plain text until the game has an interface of its own.
        private void OnGUI()
        {
            GameRules rules = root.Rules;
            string text = rules.Phase switch
            {
                Phase.Won => "Won. Press R to play again.",
                Phase.Lost => "Out of time. Press R to try again.",
                _ => $"Coins: {rules.Coins}   Time: {rules.SecondsLeft:F0}   Wins: {root.Wins}",
            };
            GUI.Label(new Rect(20f, 20f, 600f, 40f), text);
        }
    }
}
