import * as fs from "node:fs";
import * as path from "node:path";
import {
  Contract,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";

export const SOROBAN_TESTNET_DEPLOYMENT = {
  repo: "agenthustle",
  network: "Stellar Testnet",
  rpcUrl: "https://soroban-testnet.stellar.org",
  networkPassphrase: Networks.TESTNET,
  contractId: "CDAI3I5NMLBTU4UZGCKXOL3WSC54Z4A7EOABBITL6PC7LECSYYJ2AXST",
  tokenAddress: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
  wasmHashHex: "1aa86e2ed00980b3f42ef6d31fb59ff27c6a99538bd4f229134f3e2a8e39ed92",
  explorerUrl: "https://stellar.expert/explorer/testnet/contract/CDAI3I5NMLBTU4UZGCKXOL3WSC54Z4A7EOABBITL6PC7LECSYYJ2AXST",
  verifiedTxs: {
    initTx: "c26a1b51249c4d258147c0866b313e6563c18b2309920a1e628a4691800273a4",
    fundRewardPoolTx: "c7a818533cf8601825daaa24faf4ac4a5d642ccb5c48d2819d5482ef4b992d7d",
    registerGoalTx: "2e498bcd5fed6c72c6b429381ebbbd5457442fd8de1e56bf783b429a403e0d27",
    completeGoalTx: "632669685cc92aa9f4007840b614c78f21fee1e46a9cd87366b153689389967c",
  },
} as const;

export interface TestnetDeploymentConfig {
  contractId: string;
  rpcUrl: string;
  networkPassphrase: string;
  network: string;
}

export function loadTestnetDeployment(
  deploymentPath: string = path.resolve(process.cwd(), "deployment.testnet.json")
): TestnetDeploymentConfig {
  try {
    const raw = fs.readFileSync(deploymentPath, "utf8");
    const parsed = JSON.parse(raw) as Partial<TestnetDeploymentConfig>;
    return {
      contractId: parsed.contractId || SOROBAN_TESTNET_DEPLOYMENT.contractId,
      rpcUrl: parsed.rpcUrl || SOROBAN_TESTNET_DEPLOYMENT.rpcUrl,
      networkPassphrase: parsed.networkPassphrase || SOROBAN_TESTNET_DEPLOYMENT.networkPassphrase,
      network: parsed.network || SOROBAN_TESTNET_DEPLOYMENT.network,
    };
  } catch {
    return {
      contractId: SOROBAN_TESTNET_DEPLOYMENT.contractId,
      rpcUrl: SOROBAN_TESTNET_DEPLOYMENT.rpcUrl,
      networkPassphrase: SOROBAN_TESTNET_DEPLOYMENT.networkPassphrase,
      network: SOROBAN_TESTNET_DEPLOYMENT.network,
    };
  }
}

export class SorobanModuleClient {
  public readonly server: rpc.Server;
  public readonly contract: Contract;
  public readonly contractId: string;
  public readonly rpcUrl: string;
  public readonly networkPassphrase: string;

  constructor(
    contractId: string = SOROBAN_TESTNET_DEPLOYMENT.contractId,
    rpcUrl: string = SOROBAN_TESTNET_DEPLOYMENT.rpcUrl,
    networkPassphrase: string = SOROBAN_TESTNET_DEPLOYMENT.networkPassphrase
  ) {
    this.contractId = contractId;
    this.rpcUrl = rpcUrl;
    this.server = new rpc.Server(rpcUrl);
    this.contract = new Contract(contractId);
    this.networkPassphrase = networkPassphrase;
  }

  public buildCallOperation(method: string, ...args: xdr.ScVal[]): xdr.Operation {
    return this.contract.call(method, ...args);
  }

  public async simulateRead<T = unknown>(
    callerPublicKey: string,
    method: string,
    ...args: xdr.ScVal[]
  ): Promise<T> {
    const account = await this.server.getAccount(callerPublicKey);
    const tx = new TransactionBuilder(account, {
      fee: "100000",
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(this.contract.call(method, ...args))
      .setTimeout(30)
      .build();

    const sim = await this.server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim)) {
      throw new Error(`Soroban simulation failed for ${method}: ${sim.error}`);
    }
    const retval = sim.result?.retval;
    return (retval ? scValToNative(retval) : undefined) as T;
  }

  public async getGoal<T = unknown>(callerPublicKey: string, goalId: number | bigint): Promise<T> {
    return this.simulateRead<T>(callerPublicKey, "get_goal", SorobanModuleClient.u64(goalId));
  }

  public async getMetabolism<T = unknown>(callerPublicKey: string, agentAddress: string): Promise<T> {
    return this.simulateRead<T>(
      callerPublicKey,
      "get_metabolism",
      SorobanModuleClient.address(agentAddress)
    );
  }

  public static address(addr: string): xdr.ScVal {
    return nativeToScVal(addr, { type: "address" });
  }

  public static u64(val: number | bigint): xdr.ScVal {
    return nativeToScVal(BigInt(val), { type: "u64" });
  }
}
