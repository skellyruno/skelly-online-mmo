using System;
using System.Collections;
using System.Text;
using System.Text.RegularExpressions;
using UnityEngine;
using UnityEngine.Networking;

namespace SkellOnline.Native {
    // Local qualification client only: all HP, turn, costs and progression are server-owned.
    [Serializable] public class Character { public int id,seq,stage,xp; public string path,room; }
    [Serializable] public class Fighter { public int id,hp,maxHp,resonance; public string name,robe; public bool ready,reserve; public string[] hand; }
    [Serializable] public class Encounter { public string id,status,mode; public int stage,round,bossPhase; public Fighter[] players,adds; public Fighter enemy,add; }
    [Serializable] public class Ritual { public Character character; public Encounter encounter; }
    [Serializable] public class Envelope { public int self; public Ritual ritual; }
    [Serializable] internal class CreateCommand { public string action="create",path; public int sequence; }
    [Serializable] internal class StartCommand { public string action="start",mode; public int sequence; }
    [Serializable] internal class JoinCommand { public string action="join",room; public int sequence; }
    [Serializable] internal class CastCommand { public string action="cast",art,room; public int sequence,round,target; }
    [Serializable] internal class SimpleCommand { public string action; public int sequence; }

    public sealed class RitualClient : MonoBehaviour {
        public Envelope Snapshot { get; private set; }
        public string Status { get; private set; }="Disconnected";
        public bool Busy { get; private set; }
        public event Action Changed;
        private string endpoint,token; private Coroutine worker; private bool connected; private float pollAt;
        private static readonly Regex TokenPattern=new Regex(@"\A[A-Za-z0-9_-]{43}\z");
        public void ConnectFromEnvironment() {
            if(Busy||connected)return;
            string origin=Environment.GetEnvironmentVariable("SKELL_NATIVE_ORIGIN")??"http://127.0.0.1:8787";
            string secret=Environment.GetEnvironmentVariable("SKELL_NATIVE_TOKEN")??"";
            if(!Uri.TryCreate(origin,UriKind.Absolute,out var u)||u.Scheme!="http"||u.Host!="127.0.0.1"||u.AbsolutePath!="/"||!string.IsNullOrEmpty(u.Query)||!string.IsNullOrEmpty(u.Fragment)||!string.IsNullOrEmpty(u.UserInfo)||!TokenPattern.IsMatch(secret)) { Status="Set local origin and private environment token";return; }
            endpoint=u.GetLeftPart(UriPartial.Authority)+"/ritual";token=secret;connected=true;pollAt=0;
        }
        void Update(){if(connected&&!Busy&&Time.unscaledTime>=pollAt)StartRequest(null);}
        void OnDisable(){if(worker!=null)StopCoroutine(worker);worker=null;Busy=false;connected=false;Snapshot=null;token=null;}
        bool Ready=>connected&&!Busy&&Snapshot!=null&&Snapshot.ritual!=null;
        int Next=> (Snapshot.ritual.character?.seq??0)+1;
        public void Create(string path){if(Ready&&Snapshot.ritual.character==null)StartRequest(JsonUtility.ToJson(new CreateCommand{path=path,sequence=Next}));}
        public void StartTrial(string mode){if(Ready&&Snapshot.ritual.character!=null&&Snapshot.ritual.encounter==null)StartRequest(JsonUtility.ToJson(new StartCommand{mode=mode,sequence=Next}));}
        public void Join(string room){if(Ready&&Snapshot.ritual.character!=null&&Snapshot.ritual.encounter==null&&Guid.TryParse(room,out _))StartRequest(JsonUtility.ToJson(new JoinCommand{room=room,sequence=Next}));}
        public void Begin(){if(Ready&&Snapshot.ritual.encounter?.status=="waiting")StartRequest(JsonUtility.ToJson(new SimpleCommand{action="begin",sequence=Next}));}
        public void Leave(){if(Ready&&Snapshot.ritual.encounter!=null)StartRequest(JsonUtility.ToJson(new SimpleCommand{action="leave",sequence=Next}));}
        public void Cast(string room,int round,string art,int target){
            if(!Ready)return;var r=Snapshot.ritual.encounter;if(r==null||r.id!=room||r.round!=round||r.status!="active")return;
            var self=Array.Find(r.players??Array.Empty<Fighter>(),x=>x.id==Snapshot.self);if(self==null||self.ready||self.hp<=0)return;
            if(art!="pass"&&Array.IndexOf(self.hand??Array.Empty<string>(),art)<0)return;
            StartRequest(JsonUtility.ToJson(new CastCommand{room=room,round=round,art=art,target=target,sequence=Next}));
        }
        private void StartRequest(string body){if(Busy||!connected)return;Busy=true;worker=StartCoroutine(Request(body));}
        private IEnumerator Request(string body){
            // Single in-flight lane: polling cannot overwrite a later mutation. Never retry a mutation.
            using(var req=new UnityWebRequest(endpoint,body==null?"GET":"POST")){
                req.downloadHandler=new DownloadHandlerBuffer();req.timeout=8;req.redirectLimit=0;
                req.SetRequestHeader("Authorization","Bearer "+token);
                if(body!=null){req.uploadHandler=new UploadHandlerRaw(Encoding.UTF8.GetBytes(body));req.SetRequestHeader("Content-Type","application/json");}
                yield return req.SendWebRequest();
                Envelope parsed=null;if(req.result==UnityWebRequest.Result.Success&&req.responseCode==200){try{parsed=JsonUtility.FromJson<Envelope>(req.downloadHandler.text);}catch(ArgumentException){}}
                if(parsed?.ritual!=null){Snapshot=parsed;Status="Connected";pollAt=Time.unscaledTime+.65f;}
                else {Snapshot=null;Status=req.responseCode==401?"Authorization rejected":body!=null?"Command outcome uncertain or rejected — refreshing; no automatic retry":"Disconnected — refreshing";pollAt=Time.unscaledTime+(body!=null?.1f:1.5f);if(req.responseCode==401){connected=false;token=null;}}
            }
            Busy=false;worker=null;Changed?.Invoke();
        }
    }
}
