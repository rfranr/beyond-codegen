import copy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'conformance'))
from checker import Oracle, Mismatch, check_files
from generate import bounded, sampled, transition_cover


class CheckerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.graph = json.loads((ROOT / 'artifacts/conformance/graph.json').read_text())
        cls.oracle = Oracle(cls.graph)

    def fixture(self):
        commands = [self.graph['commands'][0]] * 2
        state = self.graph['initial']
        response = {'initial': self.graph['nodes'][state]['view'], 'events': []}
        for command in commands:
            edge = self.oracle.edges[state][json.dumps(command, sort_keys=True, separators=(',', ':'))]
            state = edge['to']
            response['events'].append({'command': command, 'result': edge['result'], 'view': self.graph['nodes'][state]['view']})
        return commands, copy.deepcopy(response)

    def test_exact_trace_and_offline_files(self):
        commands, response = self.fixture()
        self.oracle.check(commands, response)
        request = {'configuration': self.graph['configuration'], 'commands': commands}
        self.assertEqual(check_files(self.oracle, [json.dumps(request)], [json.dumps(response)]), 1)

    def test_wrong_outputs_observations_and_lengths_rejected(self):
        commands, response = self.fixture()
        for edit in ['result', 'view', 'initial', 'event-count', 'extra-field', 'command-order', 'boolean-for-number']:
            changed = copy.deepcopy(response)
            if edit == 'result': changed['events'][0]['result'] = 'not-an-allowed-result'
            if edit == 'view': changed['events'][0]['view']['available'] = -100
            if edit == 'initial': changed['initial']['receiptCount'] = 999
            if edit == 'event-count': changed['events'].pop()
            if edit == 'extra-field': changed['events'][0]['internal'] = 'irrelevant'
            if edit == 'command-order': changed['events'][0]['command']['key'] = 'outside-alphabet'
            if edit == 'boolean-for-number': changed['initial']['available'] = True
            with self.subTest(edit=edit), self.assertRaises(Mismatch):
                self.oracle.check(commands, changed)
        with self.assertRaises(Mismatch):
            check_files(self.oracle, [], [json.dumps(response)])

    def test_malformed_relation_rejected(self):
        for edit in ['missing-edge', 'nondeterministic', 'bad-target']:
            graph = copy.deepcopy(self.graph)
            if edit == 'missing-edge': graph['nodes'][0]['edges'].pop()
            if edit == 'nondeterministic': graph['nodes'][0]['edges'].append(graph['nodes'][0]['edges'][0])
            if edit == 'bad-target': graph['nodes'][0]['edges'][0]['to'] = -1
            with self.subTest(edit=edit), self.assertRaises(ValueError):
                Oracle(graph)

    def test_generation_is_independent_of_exporter_edge_order(self):
        changed = copy.deepcopy(self.graph)
        changed['commands'].reverse()
        for node in changed['nodes']: node['edges'].reverse()
        self.assertEqual(list(bounded(self.graph, 2)), list(bounded(changed, 2)))
        self.assertEqual(list(sampled(self.graph)), list(sampled(changed)))
        self.assertEqual(list(transition_cover(self.graph)), list(transition_cover(changed)))

    def test_generation_covers_every_exported_edge(self):
        cover = list(transition_cover(self.graph))
        self.assertEqual(len(cover), len(self.graph['nodes']) * len(self.graph['commands']))
        self.assertEqual(max(map(len, cover)), 4)


if __name__ == '__main__':
    unittest.main()
