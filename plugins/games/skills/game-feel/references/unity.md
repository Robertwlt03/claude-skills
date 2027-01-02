# Unity

Contents: one owner for the game's speed, jump, notes, recording.

Written against the documentation of 6000.3 and Input System 1.14, **not yet compiled or run**.
Read the project's version first. Put the numbers into the project's tuning asset if it has one.

## Hit stop: one owner for the game's speed

Pausing the two fighters with `Animator.speed = 0` is the smaller choice and often enough. When the
whole game stops for a moment, one component owns `Time.timeScale`, so nobody has to remember an
old value: two hits at once, a pause and a slow motion cannot leave a wrong speed behind.

```csharp
using UnityEngine;
using UnityEngine.SceneManagement;

// Creates itself. Nothing else in the game sets Time.timeScale: a pause menu sets Paused.
[DefaultExecutionOrder(-100)]
public sealed class GameSpeed : MonoBehaviour
{
    const float MaxChain = 0.25f; // overlapping hits never freeze longer than this
    const float Rest = 0.1f; // the game runs at least this long before the next freeze

    public static GameSpeed Instance { get; private set; }

    public float Base { get; set; } = 1f; // a slow motion sets this
    public bool Paused { get; set; }
    public bool HitStopEnabled { get; set; } = true;
    public double Clock { get; private set; } // real seconds, without the time spent in pause

    double start = double.NegativeInfinity;
    double end = double.NegativeInfinity;

    // Runs on every start of play mode, so no old value survives when domain reload is off.
    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
    static void Create()
    {
        var holder = new GameObject(nameof(GameSpeed));
        DontDestroyOnLoad(holder);
        Instance = holder.AddComponent<GameSpeed>();
    }

    public void Hit(float seconds)
    {
        if (!HitStopEnabled) return;
        if (Clock >= end)
        {
            if (Clock < end + Rest) return;
            start = Clock;
        }
        end = System.Math.Min(start + MaxChain, System.Math.Max(end, Clock + seconds));
        Apply();
    }

    void Update()
    {
        if (!Paused) Clock += Time.unscaledDeltaTime;
        Apply();
    }

    void Apply()
    {
        var stopped = Paused || Clock < end;
        Time.timeScale = stopped ? 0f : Base;
    }

    void Release(Scene scene, LoadSceneMode mode) => end = double.NegativeInfinity;

    void OnEnable() => SceneManager.sceneLoaded += Release;

    void OnDisable()
    {
        SceneManager.sceneLoaded -= Release;
        Time.timeScale = 1f;
    }
}
```

- A scale of 0 stops `FixedUpdate` and every `WaitForSeconds`. A coroutine that ends a freeze
  waits with `WaitForSecondsRealtime`, and that one runs on in the pause menu.
- A new scale counts from the next frame.

## Jump: the press survives the freeze

```csharp
using UnityEngine;
using UnityEngine.InputSystem;

// The part of a CharacterController player that jumps. Gravity and jumpSpeed stay what they were.
public sealed class PlayerJump : MonoBehaviour
{
    const float Coyote = 0.1f;
    const float Buffer = 0.1f;
    const float Cut = 0.5f; // letting go while rising keeps this much of the upward speed

    [SerializeField] InputActionReference jump; // enabled by the project's input setup
    [SerializeField] CharacterController controller;
    [SerializeField] float gravity = 20f;
    [SerializeField] float jumpSpeed = 8f;

    float groundedAt = float.NegativeInfinity;
    float pressedAt = float.NegativeInfinity;
    float rise;
    bool mayCut;

    void Update()
    {
        // Time.time stands still during the freeze, so a press made in it still counts after it.
        if (jump.action.WasPressedThisFrame()) pressedAt = Time.time;
        if (jump.action.WasReleasedThisFrame()) CutJump();
        if (Time.deltaTime == 0f) return; // a Move by zero would report "not grounded"

        if (controller.isGrounded)
        {
            groundedAt = Time.time;
            rise = Mathf.Max(rise, -2f); // keeps the feet on the ground
        }
        if (Time.time - pressedAt <= Buffer && Time.time - groundedAt <= Coyote) Jump();
        rise -= gravity * Time.deltaTime;
        controller.Move(Vector3.up * (rise * Time.deltaTime));
    }

    void Jump()
    {
        rise = jumpSpeed;
        pressedAt = groundedAt = float.NegativeInfinity; // used up, or one press jumps twice
        mayCut = true;
    }

    void CutJump()
    {
        if (mayCut && rise > 0f) rise *= Cut;
        mayCut = false;
    }
}
```

`isGrounded` tells what the **last** `Move` touched. A player that moves sideways too makes one
`Move` with both parts; two calls a frame spoil the answer. That a `Move` by zero loses the ground
is this skill's reading of that page, to be checked in the editor.

## Notes

- **Flash:** every flash asks one function first: `GameSpeed.Instance.Clock` is at least 0.34 s past
  the last flash. Hits within 0.03 s may light up together. Return to a fixed base color.
- **Shake:** a Cinemachine impulse source, or an offset set in `LateUpdate` and taken back before
  the camera moves again. Count it in `Time.unscaledDeltaTime`, or it stands still in the freeze.
- Tweens with the project's tween library or a small coroutine with an easing curve.
- **Rumble:** `Gamepad.current` can be null, and `SetMotorSpeeds` has no duration. Set both motors
  to 0 yourself, and call `InputSystem.ResetHaptics()` on pause, on a scene change and on quitting.
- **VR:** `XRSettings.isDeviceActive` blocks camera effects.
- Reduced motion: this skill found no engine-wide setting. Offer the switch in the game's settings.

## Recording for the checker

For the test only, on any object of the scene; `proof.md` explains the fields. `Invariant` matters:
on a German computer a plain `$"{1.5f}"` writes `1,5`, which is no valid JSON.

```csharp
using System.Collections.Generic;
using UnityEngine;
using static System.FormattableString;

[DefaultExecutionOrder(1000)]
public sealed class FeelTrace : MonoBehaviour
{
    static readonly Dictionary<string, List<string>> Notes = new();

    // FeelTrace.Note("press", "jump"), FeelTrace.Note("fx", "hit")
    public static void Note(string key, string what)
    {
        if (!Notes.TryGetValue(key, out var names)) Notes[key] = names = new List<string>();
        names.Add($"\"{what}\"");
    }

    void Start()
    {
        Notes.Clear(); // a static value can survive from the last start of play mode
        Application.SetStackTraceLogType(LogType.Log, StackTraceLogType.None);
        Debug.Log("FEEL {\"feel\":1,\"reducedMotion\":false}");
    }

    void LateUpdate()
    {
        var paused = GameSpeed.Instance.Paused ? "true" : "false";
        var now = Time.realtimeSinceStartupAsDouble;
        var line = Invariant($"\"t\":{now},\"speed\":{Time.timeScale}");
        // and shake, scale, fov and flash, read from the objects that show them
        foreach (var (key, names) in Notes) line += $",\"{key}\":[{string.Join(",", names)}]";
        Debug.Log($"FEEL {{{line},\"paused\":{paused}}}");
        Notes.Clear();
    }
}
```
