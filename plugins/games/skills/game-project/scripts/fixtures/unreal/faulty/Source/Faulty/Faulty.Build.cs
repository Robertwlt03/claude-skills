public class Faulty : ModuleRules
{
    public Faulty(ReadOnlyTargetRules Target) : base(Target)
    {
        // "UnrealEd" in a comment is fine.
        PrivateDependencyModuleNames.Add("UnrealEd");
    }
}
