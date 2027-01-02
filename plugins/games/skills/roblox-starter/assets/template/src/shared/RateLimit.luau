--!strict
-- A token bucket per key: `capacity` requests at once, refilled at `perSecond`.
export type Limiter = {
	allow: (self: Limiter, key: any, now: number) -> boolean,
	forget: (self: Limiter, key: any) -> (),
}

local RateLimit = {}

function RateLimit.new(capacity: number, perSecond: number): Limiter
	local buckets: { [any]: { left: number, at: number } } = {}
	local limiter = {}
	function limiter.allow(_self: Limiter, key: any, now: number): boolean
		local bucket: { left: number, at: number } = buckets[key] or { left = capacity, at = now }
		bucket.left = math.min(capacity, bucket.left + (now - bucket.at) * perSecond)
		bucket.at = now
		buckets[key] = bucket
		if bucket.left < 1 then
			return false
		end
		bucket.left -= 1
		return true
	end
	function limiter.forget(_self: Limiter, key: any)
		buckets[key] = nil
	end
	return limiter :: Limiter
end

return RateLimit
