using System;
using System.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEditor.Animations;
using UnityEngine;
using UnityEngine.Rendering;
using SkellOnline.Native;
namespace SkellOnline.Editor {
    public static class BuildCandidateArena {
        const string Root="Assets/SkellOnline";
        [Serializable] class Expected { public string name; public string[] clips; public bool rigged; }
        [Serializable] class Catalog { public Expected[] models; }
        static bool Matches(string imported,string source)=>imported==source||imported.EndsWith("|"+source)||imported.EndsWith("_"+source);
        [MenuItem("Skell Online/Build Candidate Arena")]
        public static void Build(){
            if(EditorApplication.isPlayingOrWillChangePlaymode)throw new InvalidOperationException("Stop play mode first");
            if(AssetDatabase.IsValidFolder(Root+"/Generated")||AssetDatabase.IsValidFolder(Root+"/Resources"))throw new InvalidOperationException("Existing candidate: preserve it; use a fresh project");
            var required=new[]{"returned-ash","returned-crimson","returned-verdant","hollow-initiate","veiled-sentinel","keeper-of-the-threshold","inkbound-revenant","buried-bellkeeper","buried-bellkeeper-awakened","nameless-reliquary-guardian","bound-echo","graveyard_mausoleum","graveyard_headstone","hollowwood_gnarled_tree","gothic_lantern_post","gothic_pointed_archway","ritual_dais_graveyard"};
            var manifest=AssetDatabase.LoadAssetAtPath<TextAsset>(Root+"/Imported/expected.json");if(manifest==null)throw new InvalidOperationException("Missing verified export manifest");var catalog=JsonUtility.FromJson<Catalog>(manifest.text);
            foreach(string name in required){var path=Root+"/Imported/"+name+".fbx";if(AssetDatabase.LoadAssetAtPath<GameObject>(path)==null)throw new InvalidOperationException("Missing imported model "+name);}
            if(!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())return;
            AssetDatabase.CreateFolder(Root,"Generated");AssetDatabase.CreateFolder(Root,"Resources");AssetDatabase.CreateFolder(Root+"/Resources","SkellOnline");AssetDatabase.CreateFolder(Root+"/Resources/SkellOnline","Models");
            foreach(string name in required){string path=Root+"/Imported/"+name+".fbx";var importer=(ModelImporter)AssetImporter.GetAtPath(path);var initial=AssetDatabase.LoadAssetAtPath<GameObject>(path);bool rigged=initial.GetComponentsInChildren<SkinnedMeshRenderer>(true).Length>0;var expected=catalog.models.Single(x=>x.name==name);if(expected.rigged!=rigged)throw new InvalidOperationException("Rig import mismatch: "+name);
                if(rigged){importer.animationType=ModelImporterAnimationType.Generic;importer.importAnimation=true;importer.optimizeGameObjects=false;importer.SaveAndReimport();}
                var model=AssetDatabase.LoadAssetAtPath<GameObject>(path);var instance=(GameObject)PrefabUtility.InstantiatePrefab(model);try{
                    if(rigged){var clips=AssetDatabase.LoadAllAssetsAtPath(path).OfType<AnimationClip>().Where(c=>!c.name.StartsWith("__preview__")).ToArray();foreach(var clip in expected.clips)if(!clips.Any(c=>Matches(c.name,clip)))throw new InvalidOperationException("Missing exported clip "+name+"/"+clip);var idle=clips.FirstOrDefault(c=>Matches(c.name,"Idle"));if(idle==null)throw new InvalidOperationException("No Idle clip: "+name);
                        var controller=AnimatorController.CreateAnimatorControllerAtPath(Root+"/Generated/"+name+".controller");var state=controller.layers[0].stateMachine.AddState("Idle");state.motion=idle;controller.layers[0].stateMachine.defaultState=state;
                        foreach(string action in new[]{"Cast","Hit","Defeat","Death","Victory","Awaken_Morph"}){var clip=clips.FirstOrDefault(c=>Matches(c.name,action));if(clip==null)continue;var st=controller.layers[0].stateMachine.AddState(action);st.motion=clip;var transition=st.AddTransition(state);transition.hasExitTime=true;transition.exitTime=1;transition.duration=.12f;}
                        var animator=instance.GetComponent<Animator>()??instance.AddComponent<Animator>();animator.runtimeAnimatorController=controller;animator.applyRootMotion=false;}
                    PrefabUtility.SaveAsPrefabAsset(instance,Root+"/Resources/SkellOnline/Models/"+name+".prefab");
                }finally{UnityEngine.Object.DestroyImmediate(instance);}}
            var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
            RenderSettings.ambientMode=AmbientMode.Flat;RenderSettings.ambientLight=new Color(.12f,.15f,.20f);RenderSettings.fog=true;RenderSettings.fogMode=FogMode.ExponentialSquared;RenderSettings.fogColor=new Color(.055f,.073f,.095f);RenderSettings.fogDensity=.025f;
            var camera=new GameObject("Graveyard Camera").AddComponent<Camera>();camera.tag="MainCamera";camera.clearFlags=CameraClearFlags.SolidColor;camera.backgroundColor=RenderSettings.fogColor;camera.transform.position=new Vector3(10,8,-12);camera.transform.LookAt(new Vector3(0,1,0));camera.fieldOfView=48;
            var moon=new GameObject("Cold moonlight").AddComponent<Light>();moon.type=LightType.Directional;moon.color=new Color(.62f,.76f,1);moon.intensity=.75f;moon.shadows=LightShadows.Soft;moon.transform.rotation=Quaternion.Euler(48,-36,0);
            Place("ritual_dais_graveyard",Vector3.zero,0).transform.localScale=new Vector3(1.6f,1,1.6f);Place("graveyard_mausoleum",new Vector3(0,0,10),180);Place("gothic_pointed_archway",new Vector3(0,0,-8),0);
            for(int side=-1;side<=1;side+=2)for(int i=0;i<3;i++){Place("graveyard_headstone",new Vector3(side*5.5f,0,i*3-3),side*20);Place("hollowwood_gnarled_tree",new Vector3(side*9,0,i*6-5),i*65);}
            for(int side=-1;side<=1;side+=2){var pos=new Vector3(side*5,0,0);Place("gothic_lantern_post",pos,0);var lamp=new GameObject("Warm lantern").AddComponent<Light>();lamp.type=LightType.Point;lamp.color=new Color(1,.68f,.34f);lamp.range=5;lamp.intensity=1;lamp.transform.position=pos+Vector3.up*2;}
            var realm=new GameObject("Authenticated Realm Candidate");realm.AddComponent<RitualClient>();realm.AddComponent<ArenaCandidate>();EditorSceneManager.SaveScene(scene,Root+"/Generated/GraveyardCandidate.unity");AssetDatabase.SaveAssets();Debug.Log("Candidate scene authored. Play mode, scale, PBR materials, animation, UI and native build qualification remain required.");
        }
        static GameObject Place(string name,Vector3 p,float yaw){var prefab=AssetDatabase.LoadAssetAtPath<GameObject>(Root+"/Resources/SkellOnline/Models/"+name+".prefab");var o=(GameObject)PrefabUtility.InstantiatePrefab(prefab);o.transform.SetPositionAndRotation(p,Quaternion.Euler(0,yaw,0));return o;}
    }
}
