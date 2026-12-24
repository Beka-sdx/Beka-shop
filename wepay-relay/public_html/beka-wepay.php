<?php
// BEKA SHOP relay. Only accepts signed requests for this specific shop.
declare(strict_types=1);
ini_set('display_errors','0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
const BEKA_PUBLIC = 'XgEn70n9MjAkxvnaKPOUKXe81PoYmeuezoZDoo6fn2A=';
const BEKA_CALLBACK = 'https://beka-shop.nakamuralove24.workers.dev/api/wepay/callback';
function bekaReply(string $nonce, string $error='', string $ip='', ?array $data=null): never {
    echo json_encode(compact('nonce','error','ip','data'), JSON_UNESCAPED_SLASHES);
    exit;
}
function bekaDeny(): never {
    http_response_code(403);
    exit('{"error":"forbidden"}');
}
function bekaRead(string $url, ?array $body=null): string {
    $ch=curl_init($url);
    $config=[CURLOPT_CONNECTTIMEOUT=>3,CURLOPT_TIMEOUT=>($body?10:4),
        CURLOPT_IPRESOLVE=>CURL_IPRESOLVE_V4,CURLOPT_FOLLOWLOCATION=>false,
        CURLOPT_RETURNTRANSFER=>true,CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_SSL_VERIFYPEER=>true,
        CURLOPT_PROXY=>'',CURLOPT_PROTOCOLS=>CURLPROTO_HTTPS];
    if ($body!==null){
        $config[CURLOPT_POST]=true;
        $config[CURLOPT_HTTPHEADER]=['Content-Type: application/json'];
        $config[CURLOPT_POSTFIELDS]=json_encode($body,JSON_THROW_ON_ERROR);
    }
    curl_setopt_array($ch,$config);
    $raw=curl_exec($ch);
    if (!is_string($raw)||curl_getinfo($ch,CURLINFO_HTTP_CODE)!==200) throw new RuntimeException();
    return $raw;
}
if (($_SERVER['REQUEST_METHOD']??'')!=='POST'||!function_exists('sodium_crypto_sign_verify_detached')) bekaDeny();
$body=file_get_contents('php://input',false,null,0,4097);
$sig=base64_decode($_SERVER['HTTP_X_BEKA_SIGNATURE']??'',true);
if (!$body||strlen($body)>4096||!$sig||strlen($sig)!==64||
    !sodium_crypto_sign_verify_detached($sig,$body,base64_decode(BEKA_PUBLIC,true))) bekaDeny();
$req=json_decode($body,true,12);
$nonce=$req['nonce']??'';
if (!preg_match('/^[0-9a-f-]{36}$/D',$nonce)||abs(time()-($req['at']??0))>60||
    ($req['host']??'')!==strtolower(explode(':',$_SERVER['HTTP_HOST']??'')[0])) bekaDeny();
$dir=dirname(__DIR__).'/beka-private';
if (!is_readable($dir.'/config.php')||!function_exists('curl_init'))bekaReply($nonce,'CONFIG');
$config=require $dir.'/config.php';
if (!is_array($config)||($config['host']??'')!==$req['host'])bekaReply($nonce,'CONFIG');
$fields=$req['fields']??[];
$type=$fields['type']??'';
if(!in_array($type,['balance_inquiry','get_output','gtopup'],true))bekaDeny();
$to=['type'=>$type];
if($type==='gtopup'){
    if(($config['allow_topup']??false)!==true)bekaReply($nonce,'CLOSED');
    if(!preg_match('/^BK[a-f0-9]{18}$/D',$fields['dest_ref']??'')||
       !in_array($fields['pay_to_company']??'',['FREEFIRE','ROV-M','MLBB','HEARTOPIA','PUBGM','WUWAVEST','COD-M','IDENTITYV','ARENABO','GENSHIN','ZZZERO','HONKAISR','DRAGONRAJA'],true)||
       !preg_match('/^[0-9]{1,6}\.\d{2}$/D',$fields['pay_to_amount']??'')||
       !preg_match('/^[0-9]{2,25}( [a-zA-Z0-9]{1,10})?$/D',$fields['pay_to_ref1']??'')||
       ($fields['resp_url']??'')!==BEKA_CALLBACK)bekaDeny();
    foreach(['dest_ref','pay_to_company','pay_to_amount','pay_to_ref1','resp_url'] as $k)$to[$k]=$fields[$k];
}
if ($type==='get_output'){
    if(!preg_match('/^[1-9]\d{0,24}$/D',$fields['transaction_id']??''))bekaDeny();
    $to['transaction_id']=$fields['transaction_id'];
}
// Keep replay protection, rate limiting and payment claims outside the web root.
$lock=@fopen($dir.'/requests.lock','c+');
if(!$lock||!flock($lock,LOCK_EX))bekaReply($nonce,'STORAGE');
$old=stream_get_contents($lock);
$prior=$old===''?[]:json_decode($old,true);
if(!is_array($prior))bekaReply($nonce,'STORAGE');
$ts=microtime(true);
$recent=array_filter($prior,static fn($v)=>$v>=$ts-130);
if(isset($recent[$nonce]))bekaDeny();
if($recent&&max($recent)>$ts-0.35)bekaReply($nonce,'LIMITED');
$recent[$nonce]=$ts;
$bytes=json_encode($recent);
if(!rewind($lock)||!ftruncate($lock,0)||fwrite($lock,$bytes)!==strlen($bytes)||!fflush($lock))bekaReply($nonce,'STORAGE');
try{$ip=trim(bekaRead('https://api.ipify.org'));}catch(Throwable){bekaReply($nonce,'IP_CHECK');}
if(!filter_var($ip,FILTER_VALIDATE_IP,FILTER_FLAG_IPV4|FILTER_FLAG_NO_PRIV_RANGE|FILTER_FLAG_NO_RES_RANGE))bekaReply($nonce,'IP_CHECK');
$allowed = explode(',', (string)($req['ip'] ?? ''));
if(count($allowed)>2 || !in_array($ip,$allowed,true))bekaReply($nonce,'IP_MISMATCH',$ip);
$user=trim($config['username']??'');
$hash=strtolower(trim($config['password_hash']??''));
if(!$user||!preg_match('/^[a-f0-9]{32}$/D',$hash))bekaReply($nonce,'NO_ACCOUNT',$ip);
$to['username']=$user;
$to['password_hash']=$hash;
if($type==='gtopup'){
    $claim=@fopen($dir.'/'.$to['dest_ref'].'.claim','x');
    if(!$claim)bekaReply($nonce,'STORAGE',$ip);
    fclose($claim);
}
$last=@file_get_contents($dir.'/last-request');
if($last!==false&&($gap=microtime(true)-(float)$last)<0.35)usleep((int)(min(0.35,0.35-$gap)*1000000));
if(file_put_contents($dir.'/last-request',(string)microtime(true))===false)bekaReply($nonce,'STORAGE',$ip);
try{
    $response=bekaRead('https://www.wepay.in.th/client_api.json.php',$to);
    $result=json_decode($response,true,16,JSON_THROW_ON_ERROR|JSON_BIGINT_AS_STRING);
    if(!is_array($result)||!preg_match('/^\d{5}$/D',(string)($result['code']??'')))throw new RuntimeException();
    $data=['code'=>(string)$result['code']];
    if($type==='balance_inquiry'&&is_numeric($result['available_balance']??null))$data['available_balance']=$result['available_balance'];
    if($type==='gtopup'&&isset($result['transaction_id']))$data['transaction_id']=(string)$result['transaction_id'];
    if($type==='get_output'&&isset($result['output'])){
        parse_str($result['output'],$parsed);
        $data['output']=http_build_query(array_intersect_key($parsed,array_flip(['status','dest_ref','transaction_id'])));
    }
    bekaReply($nonce,'',$ip,$data);
}catch(Throwable){bekaReply($nonce,'UPSTREAM',$ip);}
