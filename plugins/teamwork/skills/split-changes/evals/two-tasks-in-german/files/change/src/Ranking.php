<?php
declare(strict_types=1);

/** @param array<string, int> $points */
function ranking(array $points): array
{
    arsort($points);

    return array_keys($points);
}
