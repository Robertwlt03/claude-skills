<?php
declare(strict_types=1);

final class Retry
{
    /** @return array{shop: string, attempt: int} */
    public static function next(string $shopId, int $attempt): array
    {
        return ['shop' => $shopId, 'attempt' => $attempt + 1];
    }
}
