--!strict
-- Writes the recording that feel-check.mjs judges: one line per frame into the output.
--
-- Start:  for a test only, on the client: local trace = FeelTrace.new({ reducedMotion = false })
--         trace.Press("attack"), trace.Answer("attack"), trace.Fx("hit"), and trace.Frame(...) at
--         the end of every frame. references/proof.md says what each one means.
-- Needs:  Roblox. Prints only. Remove it before you publish.

local HttpService = game:GetService("HttpService")

export type Trace = {
    Press: (action: string) -> (),
    Answer: (action: string) -> (),
    Ignored: (action: string) -> (),
    Fx: (name: string) -> (),
    Frame: (now: number, channels: { [string]: any }) -> (),
}

local FeelTrace = {}

function FeelTrace.new(header: { [string]: any }): Trace
    local frame: { [string]: any } = {}
    local function write(line: { [string]: any })
        print("FEEL " .. HttpService:JSONEncode(line))
    end
    local function noter(key: string)
        return function(name: string)
            frame[key] = frame[key] or {}
            table.insert(frame[key], name)
        end
    end
    local first = table.clone(header)
    first.feel = 1
    write(first)
    return {
        Press = noter("press"),
        Answer = noter("answer"),
        Ignored = noter("ignored"),
        Fx = noter("fx"),
        Frame = function(now, channels)
            frame.t = now
            for name, value in channels do
                frame[name] = value
            end
            write(frame)
            frame = {}
        end,
    }
end

return FeelTrace
