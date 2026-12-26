<?php
declare(strict_types=1);

final class Quiz
{
    public static function score(int $right): int
    {
        return $right * 10;
    }
}
