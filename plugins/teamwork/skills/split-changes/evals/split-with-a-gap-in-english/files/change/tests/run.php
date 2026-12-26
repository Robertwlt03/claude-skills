<?php
declare(strict_types=1);
require __DIR__ . '/../src/total.php';
$failed = 0;
function check(string $name, mixed $expected, mixed $actual): void
{
    global $failed;
    $ok = $expected === $actual;
    $failed += $ok ? 0 : 1;
    echo ($ok ? 'ok   ' : 'FAIL ') . $name . PHP_EOL;
}
check('gross', 11.9, total(10.0));
exit($failed === 0 ? 0 : 1);
