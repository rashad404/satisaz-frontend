<?php
// Loopback-only UI harness. Never loads Laravel, tenant files, tokens or provider configuration.
use App\Services\Sales\SalesDesk;
if(PHP_SAPI!=='cli-server'||$_SERVER['HTTP_HOST']!=='127.0.0.1:3913'||$_SERVER['REMOTE_ADDR']!=='127.0.0.1'){
    http_response_code(403);exit;
}
umask(0077);
$path=parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH);
header('Cache-Control: no-store');
header("Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
header('X-Content-Type-Options: nosniff');
if(in_array($path,['/offer-messages.mjs','/approvals.mjs','/dashboard.css','/dashboard.mjs','/report.mjs','/preview.mjs','/customer.mjs','/contact.mjs','/priorities.mjs','/birthdays.mjs','/growth.mjs','/outreach.mjs','/timing.mjs'],true)){
    header('Content-Type: '.($path==='/dashboard.css'?'text/css':'application/javascript'));
    readfile(__DIR__.'/../components/sales'.$path);exit;
}
if($path==='/campaign-test.mjs'){
    header('Content-Type: application/javascript');
    readfile(__DIR__.'/campaign-test.mjs');exit;
}
if(in_array($path,['/campaign-test','/automation-test'],true)){
    echo '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Satis practice</title><link rel="stylesheet" href="/dashboard.css"><body style="margin:0"><div id="sales"></div><script type="module" src="/campaign-test.mjs"></script></body></html>';
    exit;
}
if($path==='/signup-test.mjs'){
    header('Content-Type: application/javascript');
    readfile(__DIR__.'/signup-test.mjs');exit;
}
if(in_array($path,['/signup-test','/checkout-test'],true)){
    echo '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Practice signup approvals</title><link rel="stylesheet" href="/dashboard.css"><body style="margin:0"><aside style="font:15px system-ui;background:#14383c;color:white;text-align:center;padding:10px">Practice only · Synthetic accounts and drafts · Nothing will be sent · Reload to reset</aside><div id="sales"></div><script type="module" src="/signup-test.mjs"></script></body></html>';
    exit;
}
if($path==='/'||$path==='/sales'){
    echo '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sales | Satis.az</title><link rel="stylesheet" href="/dashboard.css"><body style="margin:0"><div id="sales"></div><script type="module" src="/preview.mjs"></script></body></html>';
    exit;
}
if(!preg_match('~^/api/sales(?:/([1-9][0-9]*|reviews|drafts)(/customer)?)?$~D',$path,$match)){http_response_code(404);exit;}
require __DIR__.'/../../backend/app/Services/Sales/SalesDesk.php';
$dir=__DIR__.'/../../backend/storage/app/private/sales-sample';
$desk=new SalesDesk($dir,1);
$agents=[1=>'Idrak',2=>'Backup',3=>'Rashad'];
$now=time();
if(!$desk->board($now)){
    $seed=[
        ['hosting','checkout',4],['domain','renewal',120,-2],['support','interest',6],
        ['email','checkout',26],['hosting','renewal',96,3],['domain','checkout',0.25],
        ['hosting','checkout',100,0,12000],['domain','renewal',190,-4,2500],
        ['general','signup',2],['hosting','renewal',50,8],['email','checkout',57,0,9600],
        ['domain','checkout',18],['hosting','checkout',30],['website','interest',1],
        ['domain','renewal',100,9],['domain','checkout',38,0,4000],['hosting','renewal',144,-1],
        ['support','checkout',88,0,9900],['email','interest',20],['domain','renewal',168,1,2500]
    ];
    foreach($seed as $i=>$item){
        [$product,$type,$age]=$item;
        $e=['account'=>(string)(7101+$i),'ref'=>'sample'.$i,'product'=>$product,'key'=>'open'.$i,
            'type'=>$type,'at'=>$now-(int)($age*3600),'expires'=>$now+($item[3]??0)*86400];
        $desk->ingest($e);
        if($i%4!==2)$desk->update($i+1,['version'=>1,'owner'=>($i%3)+1,'status'=>$i%5===3?'working':'open'],3,[1,2,3],$e['at']+60);
        if(isset($item[4]))$desk->ingest(['key'=>'paid'.$i,'type'=>$type==='renewal'?'renewed':'paid',
            'cents'=>$item[4],'currency'=>'AZN','at'=>$now-1200]+$e);
        if(in_array($i,[11,12,14]))$desk->ingest(['key'=>'hold'.$i,'type'=>[11=>'optout',12=>'support',14=>'exception'][$i]]+$e);
    }
}
header('Content-Type: application/json');
function sampleName(int $id): string {
    // Fictional people for the isolated sample workspace.
    $names=[
        1=>'Leyla Məmmədova','Orxan Əliyev','Nigar Həsənova','Elvin İsmayılov',
        'Aytən Rzayeva','Murad Quliyev','Günel Abbasova','Tural Hüseynov',
        'Nərmin Kərimova','Rauf Səfərov','Sevinc Əhmədova','Anar Nəcəfov',
        'Ülkər Cəfərova','Kamran Qasımov','Aysu Rəhimova','Fuad Mustafayev',
        'Lalə Vəliyeva','Emin Məlikov','Fidan Osmanova','Samir Tağıyev'
    ];
    return $names[$id]??'';
}
if(isset($match[2])){
    $r=array_values(array_filter($desk->board($now),fn($r)=>$r['id']===(int)$match[1]))[0]??null;
    if(!$r){http_response_code(404);exit;}
    $id=$r['id'];
    $mobile=$id%2===0;
    $pages=[['/','page','general'],['/domain','page','domain'],['/aysel','compare',$r['product']],['/aysel','configure',$r['product']]];
    if(!$r['checkout'])array_pop($pages);
    $visits=[];
    foreach(array_reverse($pages) as $i=>[$page,$action,$product]){
        $visits[]=['page'=>$page,'action'=>$action,'product'=>$product,'cycle'=>$action==='compare'?'year':null,
          'at'=>$r['last']-120*$i,'browser'=>$mobile?'Safari 18':'Chrome 132','ip'=>'192.0.2.'.$id,
          'os'=>$mobile?'iOS':'macOS','device'=>$mobile?'Phone':'Desktop','locale'=>'az-AZ'];
    }
    echo json_encode(['version'=>$r['version'],'held'=>!!$r['hold']||!!$r['won'],'profile'=>[
      'account'=>$r['account'],'name'=>sampleName($id),
      'email'=>'sample'.$id.'@example.invalid','phone'=>'+1 202 555 01'.str_pad($id,2,'0',STR_PAD_LEFT),
      'country'=>'Azerbaijan','city'=>'Baku','balance'=>35+$id,'currency'=>'AZN','registered'=>'2026-09-12',
      'asOf'=>$now,'visits'=>$visits,'services'=>['domain'=>['total'=>1,'items'=>[['label'=>'sample'.$id.'.example','status'=>'Active','expiry'=>$now+90*86400]]]],
      'purchases'=>[['service'=>'domain','action'=>'buy','amount'=>40,'currency'=>'AZN','transaction_date'=>'2026-09-12']],
      'conversations'=>[['id'=>50+$id,'state'=>'closed','at'=>$r['opened']-86400]]
    ]]);exit;
}
$pending=[];
foreach([[41,'closed','skipped',260,1],[42,'active','pending',85,null],[43,'active',null,7,2]] as [$id,$state,$draft,$age,$agent]){
    $pending[]=['conversation'=>$id,'message'=>$id+500,'state'=>$state,'draft'=>$draft,'agent'=>$agent,'since'=>filemtime(__FILE__)-60*$age];
}
if(isset($match[1])){
    if($_SERVER['REQUEST_METHOD']!==(is_numeric($match[1])?'PATCH':'POST')||($_SERVER['HTTP_ORIGIN']??'')!=='http://127.0.0.1:3913'||($_SERVER['CONTENT_TYPE']??'')!=='application/json'){
        http_response_code(403);exit;
    }
    try{
        $data=json_decode(file_get_contents('php://input'),true,16,JSON_THROW_ON_ERROR);
        if($match[1]==='reviews')$desk->review($data,$pending,3,[1,2,3],$now);
        elseif($match[1]==='drafts')$desk->draft($data,3,$now);
        else $desk->update((int)$match[1],$data,3,[1,2,3],$now);
    }catch(Throwable $e){http_response_code(409);echo '{}';exit;}
}
$rows=$desk->board($now);
$names=[];
foreach($rows as $row)$names[$row['account']]=sampleName($row['id']);
$visitors=array_map(fn($r)=>['account'=>$r['account'],'deal'=>$r['id'],'at'=>$r['last'],'product'=>$r['product'],'page'=>'/aysel','action'=>$r['checkout']?'configure':'compare'],$rows);
usort($visitors,fn($a,$b)=>$b['at']<=>$a['at']);
echo json_encode(['workspace'=>'Sayt.az','sample'=>true,'manager'=>true,'actor'=>3,'agents'=>$agents,'rows'=>$rows,'visitors'=>$visitors,'names'=>$names,
    'anonymous'=>[[['page'=>'/web-hosting','at'=>filemtime(__FILE__)-60],['page'=>'/domain','at'=>filemtime(__FILE__)-180]]],
    'reviews'=>$desk->reviews($pending),'drafts'=>$desk->campaigns(),'conversion'=>$desk->conversions($now),'now'=>$now]);
