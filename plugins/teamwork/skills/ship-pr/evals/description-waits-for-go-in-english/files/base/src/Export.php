<?php
declare(strict_types=1);

require_once __DIR__ . '/Retry.php';

/** Nightly export: a failed shop is tried again. */
final class Export
{
    /** @return array{shop: string, attempt: int} */
    public function failed(string $shopId, int $attempt): array
    {
        return Retry::next($shopId, $attempt);
    }
}
