using System;
using System.Collections.Generic;
using UnityEngine;
namespace SkellOnline.Native {
    // Qualification view only, NOT a replacement for the R68 Sovereign UI.
    [RequireComponent(typeof(RitualClient))]
    public sealed class ArenaCandidate : MonoBehaviour {
        RitualClient client; readonly Dictionary<int,GameObject> actors=new(); readonly Dictionary<int,string> keys=new();
        readonly string[] bosses={"hollow-initiate","veiled-sentinel","keeper-of-the-threshold","inkbound-revenant","buried-bellkeeper","nameless-reliquary-guardian"};
        int target=-1; string joinRoom=""; Vector2 scroll;
        void Awake(){client=GetComponent<RitualClient>();client.Changed+=Refresh;client.ConnectFromEnvironment();}
        void OnDestroy(){if(client!=null)client.Changed-=Refresh;}
        void Put(int id,string model,Vector3 position,Quaternion rotation){
            if(keys.TryGetValue(id,out var prev)&&prev==model&&actors.TryGetValue(id,out var existing)&&existing!=null){existing.transform.SetPositionAndRotation(position,rotation);return;}
            if(actors.TryGetValue(id,out var old)&&old!=null)Destroy(old);actors.Remove(id);keys.Remove(id);
            var prefab=Resources.Load<GameObject>("SkellOnline/Models/"+model);if(prefab==null){Debug.LogError("Missing imported model: "+model);return;}
            actors[id]=Instantiate(prefab,position,rotation,transform);keys[id]=model;
        }
        void Refresh(){var r=client.Snapshot?.ritual?.encounter;var active=new HashSet<int>();
            if(r!=null){var players=r.players??Array.Empty<Fighter>();for(int i=0;i<players.Length;i++){var a=players[i];if(a.hp<=0)continue;active.Add(a.id);string robe=a.robe=="crimson"||a.robe=="verdant"?a.robe:"ash";Put(a.id,"returned-"+robe,new Vector3((i-(players.Length-1)*.5f)*1.7f,0,-2.8f),Quaternion.identity);}
                if(r.enemy!=null&&r.enemy.hp>0){active.Add(-1);string model=bosses[Mathf.Clamp(r.stage,0,5)];if(r.stage==4&&r.bossPhase>=2)model="buried-bellkeeper-awakened";Put(-1,model,new Vector3(0,0,2.8f),Quaternion.Euler(0,180,0));}
                var adds=r.adds??(r.add==null?Array.Empty<Fighter>():new[]{r.add});int visible=0;for(int i=0;i<adds.Length;i++){var a=adds[i];if(a.hp<=0||a.reserve)continue;int id=-2-i;active.Add(id);Put(id,"bound-echo",new Vector3((visible%2==0?-1:1)*(2.1f+visible/2*1.5f),0,3.4f),Quaternion.Euler(0,180,0));visible++;}}
            foreach(var id in new List<int>(actors.Keys)){if(active.Contains(id))continue;Destroy(actors[id]);actors.Remove(id);keys.Remove(id);}
        }
        void OnGUI(){// Deliberately a dev-only protocol harness. Production Sovereign UI remains in WebGL.
            GUILayout.BeginArea(new Rect(12,12,Mathf.Min(370,Screen.width-24),Mathf.Max(100,Screen.height-24)),GUI.skin.box);scroll=GUILayout.BeginScrollView(scroll);
            GUILayout.Label("SKELL ONLINE · NATIVE QUALIFICATION");GUILayout.Label(client.Status);var s=client.Snapshot;var r=s?.ritual?.encounter;
            GUI.enabled=!client.Busy;if(s==null){if(GUILayout.Button("Connect local realm"))client.ConnectFromEnvironment();}
            else if(s.ritual.character==null){if(GUILayout.Button("Create Martial Returned"))client.Create("martial");}
            else if(r==null){if(GUILayout.Button("Solo trial"))client.StartTrial("solo");if(GUILayout.Button("Host adaptive trial"))client.StartTrial("adaptive");joinRoom=GUILayout.TextField(joinRoom,36);if(GUILayout.Button("Join room"))client.Join(joinRoom);}
            else {GUILayout.Label($"{r.status} · Round {r.round} · Trial {r.stage+1}");GUILayout.Label(r.id);if(r.status=="waiting"&&r.players!=null&&r.players.Length>0&&r.players[0].id==s.self&&GUILayout.Button("Begin"))client.Begin();
                foreach(var a in r.players??Array.Empty<Fighter>())if(GUILayout.Button($"{a.name} {a.hp}/{a.maxHp}"))target=a.id;
                if(r.enemy!=null&&GUILayout.Button($"{r.enemy.name} {r.enemy.hp}/{r.enemy.maxHp}"))target=-1;
                var adds=r.adds??(r.add==null?Array.Empty<Fighter>():new[]{r.add});for(int i=0;i<adds.Length;i++){var a=adds[i];if(a.hp>0&&!a.reserve&&GUILayout.Button($"{a.name} {a.hp}/{a.maxHp}"))target=-2-i;}
                GUILayout.Label("Selected target: "+target);var self=Array.Find(r.players??Array.Empty<Fighter>(),x=>x.id==s.self);GUI.enabled=!client.Busy&&r.status=="active"&&self!=null&&!self.ready&&self.hp>0;
                if(self!=null){GUILayout.Label("Resonance: "+self.resonance);foreach(var art in self.hand??Array.Empty<string>())if(GUILayout.Button(art))client.Cast(r.id,r.round,art,target);if(GUILayout.Button("Pass"))client.Cast(r.id,r.round,"pass",-1);}
                GUI.enabled=!client.Busy;if(GUILayout.Button("Leave trial"))client.Leave();}
            GUI.enabled=true;GUILayout.EndScrollView();GUILayout.EndArea();
        }
    }
}
