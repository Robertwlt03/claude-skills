# Unity 6

Contents: which system, size, focus and gamepad, text and languages, the dump.

Names checked against the documentation for 6000.7 and uGUI in December 2026. I had no Unity here:
the code comes **from the documentation, not yet run on Windows** or anywhere else. What a wrong
input module does and how screenshots behave is general knowledge, not read on a page. Read
`ProjectSettings/ProjectVersion.txt` and `Packages/manifest.json` first.

## Which system

Stay with what the project has. For a new one: UI Toolkit, whose files are text and easy to change.
Take uGUI when the interface needs lit panels in the world, 3D objects inside it, or **an order of
navigation that you set by hand**: Unity's comparison for 6000.7 says UI Toolkit has none. So try
the gamepad on the first UI Toolkit window, not on the last.

## Size

- `Screen.safeArea` is in pixels with the origin at the **bottom** left. UI Toolkit counts from
  the top, so turn y around.
- Canvas Scaler "Scale With Screen Size" shrinks text on a phone as well. The inspector keeps
  showing the old size. Drawn size is the font size times the canvas's `scaleFactor`.
- `RectTransform.GetWorldCorners` gives pixels only on a canvas in Screen Space - Overlay. For
  Camera and World Space, go through `RectTransformUtility.WorldToScreenPoint` with that camera.

## Focus and gamepad

- **uGUI:** `EventSystem.current.SetSelectedGameObject` when a window opens and when it closes. A
  click on an empty place clears the selection, and then the pad is dead: on the next move with
  nothing selected, select the last one again.
- **UI Toolkit:** call `Focus()` on the first element. When the same press opened the window, do it
  one frame later, `root.schedule.Execute(() => first.Focus())`, as Unity's page shows.
- Both in one scene: one `EventSystem` with the **Input System UI Input Module** when the project
  uses the Input System package, otherwise the Standalone one. With the wrong one, the mouse may
  work while the pad does nothing.
- Explicit navigation in uGUI breaks when a button is switched off: the neighbor it names is gone.
  Prefer Automatic, and set single neighbors only where it goes wrong.
- "B" belongs to one place. Port `Windows.luau`; `Cancel` calls `CloseTop()`.
- A screenshot from edit mode shows no overlay interface, and one from an Editor in the background
  may be an old frame. Take two and compare.

## Text and languages

- TextMeshPro: `isTextOverflowing` tells that text does not fit. Auto size needs its minimum set,
  or it hides every problem by shrinking.
- The Localization package has a Pseudo-Locale (Assets > Create > Localization). By default its
  Expander adds twice the length to strings of up to 10 characters and 0.3 to those over 70, so
  it is hard enough for buttons. Remove it from the build.
- Fallback fonts: put the missing letters in before the first translation arrives.

## The dump, for uGUI

`JsonUtility` writes every field of a class, also the empty ones. A label would then carry
`"button": false` and a button `"textSize": 0`, which the check refuses. So there is one class per
kind of item.

```csharp
// UiDump.cs: for development builds only, on any object. Open a screen, call Write("pause", "tv")
// with "phone", "pc" or "tv". Only canvases in Screen Space - Overlay.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using TMPro;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

public class UiDump : MonoBehaviour
{
    [Serializable] class Tone { public int r, g, b; public float a; }
    [Serializable] class Item { public int id; public string name; public float x, y, w, h; }
    [Serializable] class ButtonItem : Item
    {
        public bool button = true, named, focusable, disabled;
        public int[] next;
    }
    [Serializable] class TextItem : Item
    {
        public string text; public float textSize; public Tone color; public bool cut;
        public Tone[] backs;
    }
    [Serializable] class Seen { public string name, view; public float w, h; public bool touch; }
    [Serializable] class SeenWithFocus : Seen { public int focus; }

    public void Write(string state, string view)
    {
        // Points on a phone (160 to the inch), pixels elsewhere. Screen.dpi can be 0 or wrong.
        float unit = view == "phone" && Screen.dpi > 0 ? Screen.dpi / 160f : 1f;
        var all = Selectable.allSelectablesArray.Where(Shown).ToArray();
        // Short ids, because the engine's own may be negative or long.
        var ids = all.Select((s, i) => (s, i)).ToDictionary(p => p.s, p => p.i + 1);
        var selected = EventSystem.current ? EventSystem.current.currentSelectedGameObject : null;
        var first = selected ? selected.GetComponent<Selectable>() : null;
        bool walk = first && ids.ContainsKey(first);
        if (!walk && view != "phone") Debug.LogError("Nothing is selected: a gamepad is stranded.");

        var items = new List<string>();
        foreach (var s in all)
        {
            var ways = new[] { s.FindSelectableOnUp(), s.FindSelectableOnDown(),
                s.FindSelectableOnLeft(), s.FindSelectableOnRight() };
            var words = s.GetComponentInChildren<TMP_Text>();
            string json = JsonUtility.ToJson(Place(new ButtonItem {
                id = ids[s], named = !(s is Button) || (words && words.text.Trim() != ""),
                focusable = s.navigation.mode != Navigation.Mode.None,
                disabled = !s.IsInteractable(),
                next = ways.Where(w => w && ids.ContainsKey(w)).Select(w => ids[w]).ToArray(),
            }, s, unit));
            items.Add(walk ? json : Without(json, "next"));
        }
        int id = all.Length;
        // Unity versions without this short form take FindObjectsSortMode.None as an argument.
        foreach (var t in FindObjectsByType<TextMeshProUGUI>())
        {
            if (t.text.Trim() == "" || !Shown(t)) continue;
            string json = JsonUtility.ToJson(Place(new TextItem {
                id = ++id, text = t.text, cut = t.isTextOverflowing,
                textSize = t.fontSize * t.transform.lossyScale.y / unit,
                color = ToneOf(t.color), backs = Backs(t),
            }, t, unit));
            var owner = t.GetComponentInParent<Selectable>();
            if (owner && ids.ContainsKey(owner))
                json = json.Substring(0, json.Length - 1) + ",\"parent\":" + ids[owner] + "}";
            items.Add(json);
        }
        float w = Screen.width / unit, h = Screen.height / unit;
        var seen = walk ? new SeenWithFocus { focus = ids[first] } : new Seen();
        seen.name = $"{state} {w:0}x{h:0}";
        (seen.view, seen.w, seen.h, seen.touch) = (view, w, h, view == "phone");
        string screen = JsonUtility.ToJson(seen);
        // The check turns this into a finding.
        if (!walk && view != "phone")
            screen = screen.Substring(0, screen.Length - 1) + ",\"focus\":null}";
        string path = Path.Combine(Application.persistentDataPath, $"ui-{state}.json");
        string list = string.Join(",\n", items);
        File.WriteAllText(path, $"{{\"screen\":{screen},\"items\":[{list}]}}");
        Debug.Log(path);
    }

    static bool Shown(MonoBehaviour b) => b.isActiveAndEnabled
        && b.transform is RectTransform r && r.rect.width > 0 && r.rect.height > 0;

    static Item Place(Item item, Component at, float unit)
    {
        var c = new Vector3[4];
        ((RectTransform)at.transform).GetWorldCorners(c); // starts bottom left, clockwise
        item.name = at.name;
        (item.x, item.y) = (c[1].x / unit, (Screen.height - c[1].y) / unit);
        (item.w, item.h) = ((c[2].x - c[1].x) / unit, (c[1].y - c[0].y) / unit);
        return item;
    }

    static string Without(string json, string list) =>
        System.Text.RegularExpressions.Regex.Replace(json, $",\"{list}\":\\[[^\\]]*\\]", "");

    static Tone ToneOf(Color32 c) => new Tone { r = c.r, g = c.g, b = c.b, a = c.a / 255f };

    // Only plain colors: behind an Image with a sprite, look at the contrast yourself.
    static Tone[] Backs(Component text) => text.GetComponentsInParent<Image>()
        .Select(i => ToneOf(i.color)).ToArray();
}
```

Not seen by it: what covers what across canvases, masks and scrolled rows, sprites, `CanvasGroup`,
and the safe area and thumb zones, which you add to `screen` by hand. For UI Toolkit, walk
`rootVisualElement.Query<VisualElement>()` and take `worldBound`, which is in panel units: multiply
by the panel's scale.
