<?php
declare(strict_types=1);

final class TeeTimes
{
    /**
     * Free start times of a day. The course closes at $close, so nobody starts then.
     *
     * @param list<string> $booked times like "0900" or "1e10" for special slots
     * @return list<string>
     */
    public static function free(int $open, int $close, int $step, array $booked): array
    {
        $free = [];
        for ($minute = $open; $minute <= $close; $minute += $step) {
            $time = sprintf('%02d%02d', intdiv($minute, 60), $minute % 60);
            if (!in_array($time, $booked, true)) {
                $free[] = $time;
            }
        }

        return $free;
    }
}
