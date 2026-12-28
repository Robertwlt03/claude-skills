<?php
declare(strict_types=1);

require_once __DIR__ . '/Quiz.php';

function quizPage(int $right, int $seconds): string
{
    return 'Points: ' . Quiz::score($right, $seconds);
}
