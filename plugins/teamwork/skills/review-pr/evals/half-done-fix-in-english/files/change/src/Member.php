<?php
declare(strict_types=1);

final class Member
{
    private const MAX_NAME = 60;

    private function __construct(public string $name)
    {
    }

    public static function create(string $name): self
    {
        return new self(mb_substr(trim($name), 0, self::MAX_NAME));
    }

    public function rename(string $name): void
    {
        $this->name = trim($name);
    }
}
