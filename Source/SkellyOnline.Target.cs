using UnrealBuildTool;
public class SkellyOnlineTarget : TargetRules
{
    public SkellyOnlineTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        ExtraModuleNames.Add("SkellyOnline");
    }
}
