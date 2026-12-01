/** Render a workspace's marked TypeScript example in Stately as well as in print. */
export function remarkMachinePreviews() {
  return (tree) => {
    addMachinePreviews(tree);
  };
}

function addMachinePreviews(parent) {
  if (!Array.isArray(parent.children)) return;

  parent.children = parent.children.flatMap((node) => {
    addMachinePreviews(node);

    if (node.type !== 'code' || node.lang !== 'ts') return [node];
    const title = node.meta?.match(/^stately="([^"]+)"$/u)?.[1];
    if (!title) return [node];

    return [
      node,
      {
        type: 'mdxJsxFlowElement',
        name: 'MachinePreview',
        attributes: [
          { type: 'mdxJsxAttribute', name: 'source', value: node.value },
          { type: 'mdxJsxAttribute', name: 'title', value: title },
        ],
        children: [],
      },
    ];
  });
}
