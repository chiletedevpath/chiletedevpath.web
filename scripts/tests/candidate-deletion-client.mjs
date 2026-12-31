import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { resolve } from "node:path";

test("Windows PowerShell reads expected Auth failures without printing their body", {skip:process.platform!=="win32"},async()=>{
  const server=createServer((request,response)=>{
    response.writeHead(request.url==="/ok"?200:403,{"Content-Type":"application/json"});
    response.end(JSON.stringify(request.url==="/ok"?{ok:true}:{code:"OTP_REJECTED",detail:"fixture-private-error"}));
  });
  await new Promise((resolve)=>server.listen(0,"127.0.0.1",resolve));
  try {
    const path=resolve("scripts/test-candidate-deletion.ps1").replaceAll("'","''");
    const command=`$tokens=$null; $issues=$null; $ast=[System.Management.Automation.Language.Parser]::ParseFile('${path}',[ref]$tokens,[ref]$issues);
      if($issues.Count){throw 'Parse failure'};
      $definition=$ast.Find({param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq 'Invoke-Candidate'},$true);
      . ([scriptblock]::Create($definition.Extent.Text));
      $base='http://127.0.0.1:${server.address().port}';
      $ok=Invoke-Candidate GET '/ok' @{};
      if($ok.ok -ne $true){throw 'Success parsing failed'};
      $denied=Invoke-Candidate POST '/denied' @{} @{fixture=$true} @(400,403);
      if($denied.code -ne 'OTP_REJECTED'){throw 'Failure parsing failed'};
      $rejected=$false;
      try{$null=Invoke-Candidate GET '/denied' @{};}catch{$rejected=$true;if($_.Exception.Message -like '*fixture-private-error*'){throw 'Body leaked'}};
      if(-not $rejected){throw 'Unexpected status accepted'};
      Write-Output 'PASS: PowerShell HTTP client';`;
    const result=await new Promise((resolve,reject)=>{
      const child=spawn("powershell.exe",["-NoLogo","-NoProfile","-NonInteractive","-Command",command],{timeout:30000,windowsHide:true});
      let stdout="",stderr="";
      child.stdout.on("data",chunk=>stdout+=chunk);
      child.stderr.on("data",chunk=>stderr+=chunk);
      child.on("error",reject);
      child.on("close",code=>resolve({code,stdout,stderr}));
    });
    assert.equal(result.code,0,result.stderr);
    assert.match(result.stdout,/PASS: PowerShell HTTP client/);
    assert.ok(!result.stdout.includes("fixture-private-error"));
  } finally { await new Promise((resolve)=>server.close(resolve)); }
});
