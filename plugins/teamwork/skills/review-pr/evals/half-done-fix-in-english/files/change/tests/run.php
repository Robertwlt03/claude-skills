<?php
declare(strict_types=1);
require __DIR__ . '/../src/Member.php';
$failed = 0;
function check(string $name, mixed $expected, mixed $actual): void
{
    global $failed;
    $ok = $expected === $actual;
    $failed += $ok ? 0 : 1;
    echo ($ok ? 'ok   ' : 'FAIL ') . $name . PHP_EOL;
}
check('trimmed', 'Demo', Member::create(' Demo ')->name);
check('limited', 60, mb_strlen(Member::create(str_repeat('a', 90))->name));
exit($failed === 0 ? 0 : 1);
