<?php
declare(strict_types=1);

final class Quiz
{
    public static function score(int $right, int $seconds): int
    {
        return $right * 10 + max(0, 30 - $seconds);
    }
}
