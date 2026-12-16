using UnrealBuildTool;
public class SkellyOnlineEditorTarget : TargetRules
{
    public SkellyOnlineEditorTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        ExtraModuleNames.Add("SkellyOnline");
    }
}
