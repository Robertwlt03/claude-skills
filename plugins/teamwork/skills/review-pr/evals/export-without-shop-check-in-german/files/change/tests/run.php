<?php
declare(strict_types=1);
require __DIR__ . '/../src/Bookings.php';
$failed = 0;
function check(string $name, mixed $expected, mixed $actual): void
{
    global $failed;
    $ok = $expected === $actual;
    $failed += $ok ? 0 : 1;
    echo ($ok ? 'ok   ' : 'FAIL ') . $name . PHP_EOL;
}
$bookings = new Bookings([7 => ['shop' => 'north', 'name' => 'Demo', 'time' => '10:00']]);
check('own booking', 'Demo', $bookings->show(7, 'north')['name'] ?? null);
check('other shop', null, $bookings->show(7, 'south'));
check('csv', 'Demo;10:00', $bookings->exportCsv(7, 'north'));
exit($failed === 0 ? 0 : 1);
