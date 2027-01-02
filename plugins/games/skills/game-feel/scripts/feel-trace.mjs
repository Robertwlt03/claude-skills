// Writes the recording that feel-check.mjs judges: one line per frame into the console.
//
// Start:  not started alone; copy it into the game for the test and remove it afterwards:
//         const trace = createTrace({ reducedMotion: false });
//         trace.press("attack"), trace.answer("attack"), trace.fx("hit"), and trace.frame(...) at
//         the end of every frame. references/proof.md says what each one means.
// Needs:  nothing. Writes with console.log, or with the function you pass.

export function createTrace(header, print = (line) => console.log(line)) {
  let frame = {};
  const write = (line) => print(`FEEL ${JSON.stringify(line)}`);
  const noter = (key) => (name) => {
    frame[key] = [...(frame[key] ?? []), name];
  };
  write({ ...header, feel: 1 });
  return {
    press: noter("press"),
    answer: noter("answer"),
    ignored: noter("ignored"),
    fx: noter("fx"),
    frame(now, channels) {
      write({ t: now, ...channels, ...frame });
      frame = {};
    },
  };
}
