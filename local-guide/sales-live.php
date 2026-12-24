<?php
// Local Satis UI only. Login, tenant access and all business operations use the real Laravel service.
if(PHP_SAPI!=='cli-server'||$_SERVER['HTTP_HOST']!=='127.0.0.1:3013'||$_SERVER['REMOTE_ADDR']!=='127.0.0.1'){
    http_response_code(403);exit;
}
umask(0077);
header('Cache-Control: private, no-store');
header('Referrer-Policy: no-referrer');
header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
$path=parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH);
$method=$_SERVER['REQUEST_METHOD'];
if(in_array($path,['/approvals.mjs','/offer-messages.mjs','/offer-code.mjs','/offers.mjs','/offers.css','/dashboard.css','/dashboard.mjs','/report.mjs','/customer.mjs','/local.mjs','/contact.mjs','/priorities.mjs','/birthdays.mjs','/growth.mjs','/outreach.mjs','/timing.mjs'],true)){
    header('Content-Type: '.(str_ends_with($path,'.css')?'text/css':'application/javascript'));
    readfile(__DIR__.'/../components/sales'.$path);exit;
}
if($path==='/'){header('Location: /sales');exit;}
if($path==='/sales'||$path==='/sales/offers'){
    echo '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sales | Satis.az</title><link rel="stylesheet" href="/dashboard.css"><link rel="stylesheet" href="/offers.css"><body style="margin:0"><div id="sales"></div><script type="module" src="/local.mjs"></script></body></html>';
    exit;
}
header('Content-Type: application/json');
function finish(int $status,array $data=[]): never {
    http_response_code($status);
    echo json_encode($data,JSON_INVALID_UTF8_SUBSTITUTE);exit;
}
if(!str_starts_with($path,'/sales/api/'))finish(404);
if($method!=='GET'&&($_SERVER['HTTP_ORIGIN']??'')!=='http://127.0.0.1:3013')finish(403);
if(($_SERVER['CONTENT_TYPE']??'')!=='application/json'||(int)($_SERVER['CONTENT_LENGTH']??0)>8192)finish(400);
$dir=dirname(__DIR__,2).'/backend/storage/app/private/sales-sessions';
if(!is_dir($dir)&&!@mkdir($dir,0700,true)&&!is_dir($dir))finish(503);
session_save_path($dir);
session_name('satis_local_sales');
session_set_cookie_params(['lifetime'=>0,'path'=>'/sales','httponly'=>true,'samesite'=>'Strict']);
session_start(['use_strict_mode'=>1,'gc_maxlifetime'=>28800,'use_only_cookies'=>1]);
function api(string $route,string $method,string $body='',?string $token=null): array {
    $headers="Accept: application/json\r\nContent-Type: application/json\r\n";
    if($token)$headers.="Authorization: Bearer ".$token."\r\n";
    $ctx=stream_context_create(['http'=>['method'=>$method,'header'=>$headers,'content'=>$body,'timeout'=>30,
        'follow_location'=>0,'ignore_errors'=>true]]);
    $text=@file_get_contents('http://127.0.0.1:8023/api/'.$route,false,$ctx);
    $status=(int)explode(' ',$http_response_header[0]??'HTTP 503')[1];
    return [$status,json_decode($text?:'{}',true)?:[]];
}
$body=file_get_contents('php://input');
if($path==='/sales/api/login'&&$method==='POST'){
    $credentials=json_decode($body,true);
    if(!is_string($credentials['password']??null))finish(400);
    $limit=$dir.'/attempts';
    $attempts=is_file($limit)?array_filter(explode(',',file_get_contents($limit)),fn($t)=>(int)$t>time()-60):[];
    if(count($attempts)>=8)finish(429);
    $attempts[]=time();
    file_put_contents($limit,implode(',',$attempts),LOCK_EX);
    [$status,$reply]=api('auth/login','POST',json_encode(['email'=>'sales-owner@local.invalid','password'=>$credentials['password']]));
    if($status!==200||empty($reply['data']['token']))finish($status===401?401:503);
    session_regenerate_id(true);
    $_SESSION=['token'=>$reply['data']['token'],'expires'=>time()+28800];
    finish(200,['ok'=>true]);
}
$token=$_SESSION['token']??null;
if(!$token)finish(401);
if($path==='/sales/api/logout'&&$method==='POST'||($_SESSION['expires']??0)<=time()){
    api('auth/logout','POST','{}',$token);
    $_SESSION=[];session_destroy();
    finish($path==='/sales/api/logout'?200:401);
}
$part=substr($path,strlen('/sales/api/board'));
if(!str_starts_with($path,'/sales/api/board')||!match($method){
    'GET'=>$part===''||$part==='/outreach'||preg_match('~^/(?:[1-9][0-9]*/customer|visitors/[1-9][0-9]*|inspector(?:/[a-f0-9-]{36})?)$~D',$part),
    'PATCH'=>preg_match('~^/[1-9][0-9]*$~D',$part),
    'POST'=>in_array($part,['/reviews','/drafts','/outreach'],true)||preg_match('~^/(?:inspector/[a-f0-9-]{36}|[1-9][0-9]*/send)$~D',$part),
    default=>false
})finish(404);
[$status,$data]=api('tenants/1/sales'.$part,$method,$body,$token);
if($status!==200)finish(in_array($status,[401,403,404,409,422,429])?$status:503);
if($part===''||($method!=='GET'&&$part!=='/outreach'&&!str_starts_with($part,'/inspector/')&&!str_ends_with($part,'/send'))){
    if(($data['sample']??null)!==false||!isset($data['rows']))finish(503);
    $data['local']=true;
}
if($part==='/outreach'&&isset($data['signals'],$data['row'])&&($data['preview']??false)===true){
    // A manual owner comparison uses the web preview client only. Never pass request input to Kai.
    $root=dirname(__DIR__,3).'/kai';
    $cmd=['/opt/homebrew/opt/node@22/bin/node','--env-file='.getenv('HOME').'/.config/sayt-aysel/.env','scripts/offer-preview.mjs'];
    $proc=proc_open($cmd,[['pipe','r'],['pipe','w'],['file','/dev/null','a']],$pipes,$root,['PATH'=>'/usr/bin:/bin']);
    if(!is_resource($proc))finish(503);
    fwrite($pipes[0],json_encode($data['signals'],JSON_THROW_ON_ERROR));
    fclose($pipes[0]);
    stream_set_timeout($pipes[1],21);
    $result=json_decode(stream_get_contents($pipes[1],4096),true);
    if(stream_get_meta_data($pipes[1])['timed_out'])proc_terminate($proc);
    fclose($pipes[1]);
    $choice=$result['choice']??null;
    if(proc_close($proc)!==0||!is_int($choice)||($choice!==-1&&!isset($data['row']['options'][$choice])))finish(503);
    finish(200,['choice'=>$choice,'reason'=>$result['reason'],'writing'=>$result['writing']??null,'row'=>$data['row']]);
}
finish(200,$data);
