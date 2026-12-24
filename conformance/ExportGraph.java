import java.nio.file.*;
import java.util.*;
import com.google.gson.*;
import tla2sany.semantic.OpDefNode;
import tlc2.module.Json;
import tlc2.tool.*;
import tlc2.tool.impl.FastTool;
import tlc2.util.Context;
import tlc2.value.IValue;
import tlc2.value.impl.*;

/** A TLC evaluator adapter, not a second implementation of ticket semantics.
 * Uses pinned TLC Java APIs; structural JSON equality, not fingerprints, deduplicates states.
 */
public final class ExportGraph {
  static JsonElement json(IValue value) throws Exception {
    return JsonParser.parseString(Json.toJson(value).val.toString());
  }
  static Value evaluate(FastTool tool, String name, TLCState state) {
    OpDefNode op = tool.getSpecProcessor().getRootModule().getOpDef(name);
    if (op == null) throw new IllegalStateException("Missing specification operator: " + name);
    return (Value) tool.eval(op.getBody(), Context.Empty, state);
  }
  static JsonObject key(TLCState state) throws Exception {
    JsonObject result = new JsonObject();
    for (String name : state.getVarsAsStrings()) result.add(name, json(state.lookup(name)));
    return result;
  }
  public static void main(String[] args) throws Exception {
    if (args.length != 3) throw new IllegalArgumentException("module-path config-path output.json");
    Path module = Path.of(args[0]).toAbsolutePath();
    FastTool tool = new FastTool(module.toString(), Path.of(args[1]).toAbsolutePath().toString(),
        new util.SimpleFilenameToStream(module.getParent().toString()));
    if (tool.hasStateOrActionConstraints() || tool.hasSymmetry())
      throw new IllegalStateException("No pruning constraints or symmetry permitted in conformance export");
    if (tool.checkAssumptions() != 0) throw new IllegalStateException("Specification assumptions failed");
    StateVec init = tool.getInitStates();
    if (init.size() != 1) throw new IllegalStateException("This deterministic interface requires one initial state");
    List<TLCState> queue = new ArrayList<>();
    Map<JsonElement, Integer> seen = new HashMap<>();
    queue.add(init.first()); seen.put(key(init.first()), 0);
    JsonArray nodes = new JsonArray(), commands = new JsonArray();
    Set<JsonElement> alphabet = new HashSet<>();
    for (int index = 0; index < queue.size(); index++) {
      TLCState state = queue.get(index);
      if (!tool.isGoodState(state)) throw new IllegalStateException("Incomplete TLC state");
      for (Action invariant : tool.getInvariants())
        if (!tool.isValid(invariant, state)) throw new IllegalStateException("Violated " + invariant.getName());
      JsonObject node = new JsonObject();
      node.add("view", json(evaluate(tool, "Observation", state)));
      FcnRcdValue replies = (FcnRcdValue) evaluate(tool, "Replies", state).toFcnRcd();
      JsonArray edges = new JsonArray();
      Set<JsonElement> inputs = new HashSet<>();
      for (Action action : tool.getActions()) {
        Value command = null;
        for (var entry : action.getParameters().entrySet())
          if (entry.getKey().toString().equals("c")) command = entry.getValue();
        if (command == null) throw new IllegalStateException("Expected quantified command c: " + action);
        JsonElement wire = json(command);
        if (!inputs.add(wire)) throw new IllegalStateException("Duplicate input action");
        if (alphabet.add(wire)) commands.add(wire);
        StateVec next = tool.getNextStates(action, state);
        if (next.size() != 1) throw new IllegalStateException("Input must have exactly one successor: " + wire);
        TLCState successor = next.first();
        JsonElement identity = key(successor);
        Integer target = seen.get(identity);
        if (target == null) {
          target = queue.size(); seen.put(identity, target); queue.add(successor);
          if (queue.size() > 20000) throw new IllegalStateException("Export safety limit exceeded; no truncated success");
        }
        JsonObject edge = new JsonObject();
        edge.add("command", wire); edge.add("result", json(replies.apply(command, 0)));
        edge.addProperty("to", target); edges.add(edge);
      }
      if (edges.size() == 0) throw new IllegalStateException("Empty input alphabet");
      node.add("edges", edges); nodes.add(node);
    }
    for (JsonElement node : nodes)
      if (node.getAsJsonObject().getAsJsonArray("edges").size() != commands.size())
        throw new IllegalStateException("Incomplete input relation");
    JsonObject graph = new JsonObject();
    graph.addProperty("format", 1); graph.addProperty("initial", 0);
    graph.add("configuration", json(evaluate(tool, "Configuration", init.first())));
    graph.add("commands", commands); graph.add("nodes", nodes);
    Files.writeString(Path.of(args[2]), new Gson().toJson(graph) + "\n");
    System.out.println("Exported " + nodes.size() + " exact reachable states and " + commands.size() + " inputs directly from TLC evaluation");
  }
}
