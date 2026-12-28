<?php
declare(strict_types=1);
require __DIR__ . '/../src/Retry.php';
$failed = 0;
function check(string $name, mixed $expected, mixed $actual): void
{
    global $failed;
    $ok = $expected === $actual;
    $failed += $ok ? 0 : 1;
    echo ($ok ? 'ok   ' : 'FAIL ') . $name . PHP_EOL;
}
check('attempt', 2, Retry::next('north', 1)['attempt']);
check('shop', 'north', Retry::next('north', 1)['shop']);
exit($failed === 0 ? 0 : 1);
