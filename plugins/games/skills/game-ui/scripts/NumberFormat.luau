--!strict
-- Writes numbers for a HUD: 1234567890 as 1.23B, or as 1,234,567,890. It cuts off instead of
-- rounding up, so nobody reads 1M while they hold 999,950 and cannot pay a price of 1M.
--
-- Start:  require it on the client; NumberFormat.short(1234567890) or .full(1234567890, "de")
-- Needs:  nothing.

local NumberFormat = {}

export type Style = { mark: string, group: string, units: { string } }

-- Add a language by adding a row. "en" is the fallback.
local styles: { [string]: Style } = {
	en = { mark = ".", group = ",", units = { "K", "M", "B", "T", "Qa", "Qi" } },
	de = {
		mark = ",",
		group = ".",
		units = { " Tsd.", " Mio.", " Mrd.", " Bio.", " Brd.", " Trill." },
	},
}

local function styleOf(language: string?): Style
	return styles[string.lower(string.sub(language or "en", 1, 2))] or styles.en
end

-- What a label shows for a value that is no number, so a bug is seen and not a wrong price.
local function broken(n: number): boolean
	return n ~= n or math.abs(n) == math.huge
end

function NumberFormat.full(n: number, language: string?): string
	if broken(n) then
		return "?"
	end
	local digits = string.format("%.0f", math.floor(math.abs(n)))
	local grouped = string.reverse(digits):gsub("(%d%d%d)", "%1 ")
	local text = string.reverse(grouped):gsub("^ ", ""):gsub(" ", styleOf(language).group)
	return if n <= -1 then "-" .. text else text
end

-- Three digits at most: 1.23B, 12.3B, 123B. All steps are whole numbers, so 1.15M stays 1.15M.
function NumberFormat.short(n: number, language: string?): string
	local size = math.abs(n)
	if broken(n) or size < 1000 then
		return NumberFormat.full(n, language)
	end
	local style = styleOf(language)
	local tier = 0
	local unit = 1
	while tier < #style.units and size >= unit * 1000 do
		tier += 1
		unit *= 1000
	end
	if size >= unit * 1000 then
		return string.format("%.2e", n)
	end
	local decimals = if size >= unit * 100 then 0 elseif size >= unit * 10 then 1 else 2
	local power = 10 ^ decimals
	local steps = size // (unit / power)
	local text = string.format("%.0f", steps // power)
	local rest = steps % power
	if rest > 0 then
		-- Zeros go only behind the mark: 1.50 becomes 1.5, but 160 stays 160.
		local tail = string.format(`%0{decimals}d`, rest):gsub("0+$", "")
		text ..= style.mark .. tail
	end
	return (if n < 0 then "-" else "") .. text .. style.units[tier]
end

return NumberFormat
