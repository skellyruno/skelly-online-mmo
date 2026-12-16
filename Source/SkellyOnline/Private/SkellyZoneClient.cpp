#include "SkellyZoneClient.h"
#include "HttpModule.h"
#include "Interfaces/IHttpResponse.h"
#include "Dom/JsonObject.h"
#include "Dom/JsonValue.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
namespace {
using skelly::online::Snapshot;
using skelly::online::ActorView;
bool Num(const FJsonObject& O,const TCHAR* K,int& V){double N;if(!O.TryGetNumberField(K,N)||!FMath::IsFinite(N)||N<MIN_int32||N>MAX_int32)return false;V=int(N);return double(V)==N;}
bool Flag(const FJsonObject& O,const TCHAR* K,bool& V){if(O.TryGetBoolField(K,V))return true;int N;if(!Num(O,K,N)||N<0||N>1)return false;V=N!=0;return true;}
bool Point(const FJsonObject& O,const TCHAR* X,const TCHAR* Y,skelly::slice::Point& P){return Num(O,X,P.x)&&Num(O,Y,P.y);}
bool Decode(const FString& Body,Snapshot& S){
    if(Body.Len()>32768)return false;
    TSharedPtr<FJsonObject> O; if(!FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Body),O)||!O)return false;
    if(!Num(*O,TEXT("self"),S.self)||!Num(*O,TEXT("tick"),S.tick)||!Num(*O,TEXT("chapter"),S.chapter)||!Flag(*O,TEXT("complete"),S.complete))return false;
    if(O->HasField(TEXT("result"))&&!Num(*O,TEXT("result"),S.result))return false;
    const TArray<TSharedPtr<FJsonValue>> *Players=nullptr,*Map=nullptr,*Markers=nullptr;
    const TSharedPtr<FJsonObject>* Enemy=nullptr;
    if(!O->TryGetArrayField(TEXT("players"),Players)||Players->Num()!=2||!O->TryGetArrayField(TEXT("map"),Map)||Map->Num()!=9||!O->TryGetArrayField(TEXT("markers"),Markers)||Markers->Num()!=3||!O->TryGetObjectField(TEXT("enemy"),Enemy)||!Enemy||!Enemy->IsValid())return false;
    for(int I=0;I<2;++I){const TSharedPtr<FJsonObject>* P=nullptr; if(!(*Players)[I].IsValid()||!(*Players)[I]->TryGetObject(P)||!P||!P->IsValid())return false;ActorView& A=S.actors[I];const FJsonObject& J=**P;
        if(!Point(J,TEXT("x"),TEXT("y"),A.pos)||!Num(J,TEXT("hp"),A.hp)||!Num(J,TEXT("mana"),A.mana)||!Num(J,TEXT("xp"),A.xp)||!Num(J,TEXT("relics"),A.relics)||!Num(J,TEXT("stage"),A.stage)||!Num(J,TEXT("shards"),A.shards)||!Num(J,TEXT("sequence"),A.sequence)||!Num(J,TEXT("downs"),A.downs)||!Flag(J,TEXT("seal"),A.seal)||!Flag(J,TEXT("ready"),A.ready))return false;
    }
    for(int Y=0;Y<9;++Y){const TArray<TSharedPtr<FJsonValue>>* Row=nullptr;if(!(*Map)[Y].IsValid()||!(*Map)[Y]->TryGetArray(Row)||!Row||Row->Num()!=13)return false;for(int X=0;X<13;++X){double N;if(!(*Row)[X].IsValid()||!(*Row)[X]->TryGetNumber(N)||(N!=0&&N!=1))return false;S.tiles[Y][X]=N!=0;}}
    for(int I=0;I<3;++I){const TArray<TSharedPtr<FJsonValue>>* Row=nullptr;if(!(*Markers)[I].IsValid()||!(*Markers)[I]->TryGetArray(Row)||!Row||Row->Num()!=2)return false;double X,Y;if(!(*Row)[0].IsValid()||!(*Row)[1].IsValid()||!(*Row)[0]->TryGetNumber(X)||!(*Row)[1]->TryGetNumber(Y)||!FMath::IsFinite(X)||!FMath::IsFinite(Y)||X<0||X>12||Y<0||Y>8||X!=int(X)||Y!=int(Y))return false;S.markers[I]={int(X),int(Y)};}
    const auto& E=**Enemy;return Point(E,TEXT("x"),TEXT("y"),S.enemy)&&Point(E,TEXT("strikeX"),TEXT("strikeY"),S.strike)&&Num(E,TEXT("hp"),S.enemyHp)&&Num(E,TEXT("target"),S.target)&&S.valid();
}
}
bool FSkellyZoneClient::Configure(int32 Port,const FString& Token){
    if(Port<1||Port>65535||Token.Len()!=43)return false;
    for(TCHAR C:Token)if(!((C>='a'&&C<='z')||(C>='A'&&C<='Z')||(C>='0'&&C<='9')||C=='-'||C=='_'))return false;
    Secret=Token;Base=FString::Printf(TEXT("http://127.0.0.1:%d"),Port);return true;
}
void FSkellyZoneClient::Poll(){if(!Base.IsEmpty()&&Session.beginPoll())Send(false);}
bool FSkellyZoneClient::Action(skelly::slice::Action A,int32 Note){const int Seq=Session.beginAction();if(!Seq)return false;Send(true,Seq,int(A),Note);return true;}
void FSkellyZoneClient::Stop(){if(Request){Request->OnProcessRequestComplete().Unbind();Request->CancelRequest();Request.Reset();}Secret.Empty();Base.Empty();Session.failed();}
void FSkellyZoneClient::Send(bool bAction,int32 Sequence,int32 ActionId,int32 Note){
    Request=FHttpModule::Get().CreateRequest();Request->SetURL(Base+(bAction?TEXT("/action"):TEXT("/state")));Request->SetVerb(bAction?TEXT("POST"):TEXT("GET"));Request->SetHeader(TEXT("Authorization"),TEXT("Bearer ")+Secret);Request->SetTimeout(5.f);
    if(bAction){Request->SetHeader(TEXT("Content-Type"),TEXT("application/json"));Request->SetContentAsString(FString::Printf(TEXT("{\"action\":%d,\"note\":%d,\"sequence\":%d}"),ActionId,Note,Sequence));}
    const TWeakPtr<FSkellyZoneClient> Weak=AsShared();
    Request->OnProcessRequestComplete().BindLambda([Weak](FHttpRequestPtr,FHttpResponsePtr Response,bool Ok){if(auto Self=Weak.Pin()){
        Self->Request.Reset();skelly::online::Snapshot Next;
        if(!Ok||!Response||Response->GetResponseCode()!=200||!Decode(Response->GetContentAsString(),Next)||!Self->Session.receive(Next)){Self->Session.failed();Self->StatusText=TEXT("Disconnected / resyncing");return;}
        Self->StatusText=TEXT("Connected / local party");
    }});
    if(!Request->ProcessRequest()){Request.Reset();Session.failed();StatusText=TEXT("Connection failed");}
}
