#include "SkellyActionClient.h"
#include "HttpModule.h"
#include "Interfaces/IHttpResponse.h"
#include "Dom/JsonObject.h"
#include "Dom/JsonValue.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
namespace {
bool Integer(double N,int& V){if(!FMath::IsFinite(N)||N<MIN_int32||N>MAX_int32)return false;V=int(N);return double(V)==N;}
bool Field(const FJsonObject& O,const TCHAR* Name,int& V){double N;return O.TryGetNumberField(Name,N)&&Integer(N,V);}
bool Decode(const FString& Body,skelly::action::online::Snapshot& S){
    if(Body.Len()>4096)return false;
    TSharedPtr<FJsonObject> O;if(!FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Body),O)||!O)return false;
    int Version=0;if(!Field(*O,TEXT("version"),Version)||Version!=1||!Field(*O,TEXT("self"),S.self)||!Field(*O,TEXT("accepted"),S.accepted)||!Field(*O,TEXT("applied"),S.applied))return false;
    const TArray<TSharedPtr<FJsonValue>>* Values=nullptr;if(!O->TryGetArrayField(TEXT("state"),Values)||!Values||Values->Num()!=37)return false;
    for(int I=0;I<37;++I){double N;if(!(*Values)[I].IsValid()||!(*Values)[I]->TryGetNumber(N)||!Integer(N,S.values[static_cast<std::size_t>(I)]))return false;}
    return S.valid();
}
}
bool FSkellyActionClient::Configure(int32 Port,const FString& Token){
    if(Port<1||Port>65535||Token.Len()!=43)return false;
    for(TCHAR C:Token)if(!((C>='a'&&C<='z')||(C>='A'&&C<='Z')||(C>='0'&&C<='9')||C=='-'||C=='_'))return false;
    Secret=Token;Base=FString::Printf(TEXT("http://127.0.0.1:%d"),Port);return true;
}
void FSkellyActionClient::Poll(){if(!Base.IsEmpty()&&Session.beginPoll())Send(FString());}
bool FSkellyActionClient::Input(const skelly::action::Input& In){
    const int Seq=Session.beginInput();if(!Seq)return false;
    Send(FString::Printf(TEXT("{\"sequence\":%d,\"input\":[%d,%d,%d,%d,%d,%d]}"),Seq,In.x,In.y,int(In.strike),int(In.dodge),int(In.interact),int(In.waltz)));return true;
}
void FSkellyActionClient::Stop(){if(Request){Request->OnProcessRequestComplete().Unbind();Request->CancelRequest();Request.Reset();}Secret.Empty();Base.Empty();Session.failed();}
void FSkellyActionClient::Send(const FString& Body){
    const bool Posting=!Body.IsEmpty();Request=FHttpModule::Get().CreateRequest();Request->SetURL(Base+(Posting?TEXT("/input"):TEXT("/state")));Request->SetVerb(Posting?TEXT("POST"):TEXT("GET"));Request->SetHeader(TEXT("Authorization"),TEXT("Bearer ")+Secret);Request->SetTimeout(3.f);
    if(Posting){Request->SetHeader(TEXT("Content-Type"),TEXT("application/json"));Request->SetContentAsString(Body);}
    const TWeakPtr<FSkellyActionClient> Weak=AsShared();
    Request->OnProcessRequestComplete().BindLambda([Weak](FHttpRequestPtr,FHttpResponsePtr Response,bool Ok){if(auto Self=Weak.Pin()){
        Self->Request.Reset();skelly::action::online::Snapshot Next;
        if(!Ok||!Response||Response->GetResponseCode()!=200||!Decode(Response->GetContentAsString(),Next)||!Self->Session.receive(Next)){Self->Session.failed();Self->StatusText=TEXT("Disconnected / resynchronizing");return;}
        Self->StatusText=TEXT("Connected / authoritative action party");
    }});
    if(!Request->ProcessRequest()){Request.Reset();Session.failed();StatusText=TEXT("Connection failed");}
}
