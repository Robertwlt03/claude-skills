<?php
declare(strict_types=1);
require __DIR__ . '/../src/QuizPage.php';
$failed = 0;
function check(string $name, mixed $expected, mixed $actual): void
{
    global $failed;
    $ok = $expected === $actual;
    $failed += $ok ? 0 : 1;
    echo ($ok ? 'ok   ' : 'FAIL ') . $name . PHP_EOL;
}
check('points', 'Points: 20', quizPage(2, 60));
exit($failed === 0 ? 0 : 1);
