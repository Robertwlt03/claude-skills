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
require __DIR__ . '/../src/Ranking.php';
check('points', 'Points: 20', quizPage(2, 60));
check('bonus', 'Points: 40', quizPage(2, 10));
check('ranking', ['b', 'a'], ranking(['a' => 1, 'b' => 2]));
exit($failed === 0 ? 0 : 1);
