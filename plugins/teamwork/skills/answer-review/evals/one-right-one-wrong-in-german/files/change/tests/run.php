<?php
declare(strict_types=1);
require __DIR__ . '/../src/TeeTimes.php';
$failed = 0;
function check(string $name, mixed $expected, mixed $actual): void
{
    global $failed;
    $ok = $expected === $actual;
    $failed += $ok ? 0 : 1;
    echo ($ok ? 'ok   ' : 'FAIL ') . $name . PHP_EOL;
}
check('first is free', '0800', TeeTimes::free(480, 540, 20, [])[0]);
check('booked is gone', false, in_array('0820', TeeTimes::free(480, 540, 20, ['0820']), true));
exit($failed === 0 ? 0 : 1);
