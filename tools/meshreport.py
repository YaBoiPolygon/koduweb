# MeshLab's checks on the two Blender models: closed, no stray pieces.  .pymeshlab/bin/python3 -I tools/meshreport.py
import pymeshlab, os
for n in ('house', 'bowl'):
    m = pymeshlab.MeshSet(); m.load_new_mesh(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../art/out', n + '.obj')); t = m.get_topological_measures()
    print(n, {k: t[k] for k in ('vertices_number', 'faces_number', 'boundary_edges', 'non_two_manifold_edges', 'non_two_manifold_vertices', 'connected_components_number', 'number_holes')})
