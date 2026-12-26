<?php
declare(strict_types=1);

function label(string $name): string
{
    return '<b>' . htmlspecialchars($name) . '</b>';
}
