<?php
declare(strict_types=1);

final class Bookings
{
    /** @param array<int, array{shop: string, name: string, time: string}> $rows */
    public function __construct(private readonly array $rows)
    {
    }

    /** @return array{shop: string, name: string, time: string}|null */
    public function show(int $id, string $shopId): ?array
    {
        $row = $this->rows[$id] ?? null;
        if ($row === null || $row['shop'] !== $shopId) {
            return null;
        }

        return $row;
    }

    /** CSV line for the download; $id and $shopId come from the request. */
    public function exportCsv(int $id, string $shopId): string
    {
        $row = $this->rows[$id] ?? null;
        if ($row === null) {
            return '';
        }

        return implode(';', [$row['name'], $row['time']]);
    }
}
