using System;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
namespace SkellOnline.Editor {
    // Separate visual qualification scene. Never replaces the server arena or existing scenes.
    public static class R81EnvironmentPreview {
        const string Imported="Assets/SkellOnline/Imported/R81_Environment.fbx";
        const string Output="Assets/SkellOnline/R81_EnvironmentPreview.unity";
        [MenuItem("Skell Online/Preview R81 Environment")]
        public static void Build(){
            if(EditorApplication.isPlayingOrWillChangePlaymode)throw new InvalidOperationException("Stop play mode");
            if(System.IO.File.Exists(Output))throw new InvalidOperationException("Preserve existing preview; choose a fresh project");
            var model=AssetDatabase.LoadAssetAtPath<GameObject>(Imported);
            if(model==null)throw new InvalidOperationException("Stage the verified private R81 FBX first");
            if(!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())return;
            var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
            var instance=(GameObject)PrefabUtility.InstantiatePrefab(model);
            var meshes=instance.GetComponentsInChildren<MeshRenderer>(true);
            if(meshes.Length==0)throw new InvalidOperationException("R81 import has no static mesh renderers");
            var bounds=meshes[0].bounds;foreach(var mesh in meshes)bounds.Encapsulate(mesh.bounds);
            if(bounds.size.sqrMagnitude<.001f)throw new InvalidOperationException("R81 scene has empty bounds");
            RenderSettings.ambientMode=AmbientMode.Flat;RenderSettings.ambientLight=new Color(.13f,.20f,.13f);
            RenderSettings.fog=true;RenderSettings.fogMode=FogMode.ExponentialSquared;RenderSettings.fogColor=new Color(.025f,.065f,.04f);RenderSettings.fogDensity=.012f;
            var moon=new GameObject("Green lunar key").AddComponent<Light>();moon.type=LightType.Directional;moon.color=new Color(.67f,.90f,.62f);moon.intensity=.85f;moon.shadows=LightShadows.Soft;moon.transform.rotation=Quaternion.Euler(35,-30,0);
            float size=Mathf.Max(2,Mathf.Max(bounds.size.x,bounds.size.z));
            var cam=new GameObject("R81 preview camera").AddComponent<Camera>();cam.tag="MainCamera";cam.backgroundColor=RenderSettings.fogColor;cam.clearFlags=CameraClearFlags.SolidColor;cam.transform.position=bounds.center+new Vector3(size*.30f,size*.25f,-size*.65f);cam.transform.LookAt(bounds.center);cam.farClipPlane=Mathf.Max(100,size*4);cam.fieldOfView=45;
            var probe=new GameObject("Environment reflection probe").AddComponent<ReflectionProbe>();probe.transform.position=bounds.center;probe.size=bounds.size+Vector3.one*2;probe.resolution=128;probe.mode=ReflectionProbeMode.Realtime;probe.refreshMode=ReflectionProbeRefreshMode.OnAwake;probe.timeSlicingMode=ReflectionProbeTimeSlicingMode.IndividualFaces;probe.boxProjection=true;
            foreach(var mesh in meshes)mesh.reflectionProbeUsage=ReflectionProbeUsage.BlendProbes;
            EditorSceneManager.SaveScene(scene,Output);AssetDatabase.SaveAssets();
            Debug.Log("R81 independent candidate authored: "+meshes.Length+" renderers. Verify actual scene coordinates, PBR import, reflection quality and play-mode GPU performance. Reflection probe is not planar reflection.");
        }
    }
}
