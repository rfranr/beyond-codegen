#!/usr/bin/env python3
"""Black-box trace membership in a TLC-exported relation. No ticket business logic."""
import argparse
import json
from pathlib import Path


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(',', ':'), allow_nan=False)


class Mismatch(ValueError):
    pass


class Oracle:
    def __init__(self, graph):
        if graph.get('format') != 1 or not graph.get('nodes') or not graph.get('commands'):
            raise ValueError('Invalid specification graph')
        self.graph = graph
        self.alphabet = {canonical(c) for c in graph['commands']}
        if len(self.alphabet) != len(graph['commands']):
            raise ValueError('Duplicate specification inputs')
        self.edges = []
        for node in graph['nodes']:
            edges = {canonical(e['command']): e for e in node['edges']}
            if set(edges) != self.alphabet or len(edges) != len(node['edges']):
                raise ValueError('Incomplete or nondeterministic specification relation')
            if any(type(e['to']) is not int or not 0 <= e['to'] < len(graph['nodes']) for e in edges.values()):
                raise ValueError('Invalid successor')
            self.edges.append(edges)
        if type(graph['initial']) is not int or not 0 <= graph['initial'] < len(self.edges):
            raise ValueError('Invalid initial state')

    def check(self, commands, response):
        state = self.graph['initial']
        if not isinstance(response, dict) or set(response) != {'initial', 'events'}:
            raise Mismatch('response must contain exactly initial and events')
        if canonical(response['initial']) != canonical(self.graph['nodes'][state]['view']):
            raise Mismatch('initial public observation differs from specification')
        if not isinstance(response['events'], list) or len(response['events']) != len(commands):
            raise Mismatch('missing or additional observed events')
        visited = set()
        for index, (command, event) in enumerate(zip(commands, response['events'])):
            token = canonical(command)
            if token not in self.edges[state]:
                raise Mismatch(f'input {index} is outside the specification alphabet')
            edge = self.edges[state][token]
            expected = {'command': command, 'result': edge['result'], 'view': self.graph['nodes'][edge['to']]['view']}
            if canonical(event) != canonical(expected):
                raise Mismatch(f'event {index}: expected {canonical(expected)}, observed {canonical(event)}')
            visited.add((state, token))
            state = edge['to']
        return visited


def check_files(oracle, requests, responses):
    from itertools import zip_longest
    count = 0
    for count, (request, response) in enumerate(zip_longest(requests, responses), 1):
        if request is None or response is None:
            raise Mismatch('request/response line counts differ')
        item = json.loads(request)
        if canonical(item['configuration']) != canonical(oracle.graph['configuration']):
            raise Mismatch('trace configuration differs from specification')
        oracle.check(item['commands'], json.loads(response))
    return count


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--graph', required=True, type=Path)
    parser.add_argument('--requests', required=True, type=Path)
    parser.add_argument('--responses', required=True, type=Path)
    args = parser.parse_args()
    oracle = Oracle(json.loads(args.graph.read_text()))
    with args.requests.open() as inputs, args.responses.open() as outputs:
        count = check_files(oracle, inputs, outputs)
    print(f'PASS {count} recorded traces conform to the exported relation (not a proof of all candidate behavior)')
