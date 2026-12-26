<?php
declare(strict_types=1);

require_once __DIR__ . '/Tax.php';

function total(float $net): float
{
    return round($net * (1 + TAX_RATE), 2);
}
