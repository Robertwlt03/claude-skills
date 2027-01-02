using System;
using UnityEngine;
using UnityEngine.InputSystem;

namespace Game
{
    /// <summary>Input by name. The game asks for "Move", never for a key.</summary>
    public sealed class GameInput : IDisposable
    {
        private readonly InputActionMap map = new InputActionMap("Play");
        private readonly InputAction move;
        private readonly InputAction restart;

        public GameInput()
        {
            move = map.AddAction("Move", InputActionType.Value, expectedControlLayout: "Vector2");
            move.AddCompositeBinding("2DVector")
                .With("Up", "<Keyboard>/w")
                .With("Down", "<Keyboard>/s")
                .With("Left", "<Keyboard>/a")
                .With("Right", "<Keyboard>/d");
            move.AddCompositeBinding("2DVector")
                .With("Up", "<Keyboard>/upArrow")
                .With("Down", "<Keyboard>/downArrow")
                .With("Left", "<Keyboard>/leftArrow")
                .With("Right", "<Keyboard>/rightArrow");
            move.AddBinding("<Gamepad>/leftStick");

            restart = map.AddAction("Restart", InputActionType.Button);
            restart.AddBinding("<Keyboard>/r");
            restart.AddBinding("<Gamepad>/start");
        }

        public Vector2 Move => move.ReadValue<Vector2>();

        /// <summary>True in one frame per press. Ask in Update, not in FixedUpdate.</summary>
        public bool RestartPressed => restart.WasPressedThisFrame();

        public void Enable()
        {
            map.Enable();
        }

        public void Disable()
        {
            map.Disable();
        }

        public void Dispose()
        {
            map.Dispose();
        }
    }
}
