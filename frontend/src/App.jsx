import React, { useEffect, useState } from 'react';
import axios from 'axios';
import io from 'socket.io-client';

const API = import.meta.env.VITE_API || 'http://localhost:4000';
const socket = io(API);

function useAuth() {
  const [user, setUser] = useState(null);
  useEffect(() => {
    const raw = localStorage.getItem('token');
    if (raw) {
      const token = JSON.parse(raw);
      setUser(token.user);
      socket.emit('join', token.user.id);
    }
  }, []);
  return { user, setUser };
}

function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [isRegister, setIsRegister] = useState(false);

  const submit = async () => {
    try {
      const path = isRegister ? '/api/auth/register' : '/api/auth/login';
      const res = await axios.post(API + path, isRegister ? { email, password, name } : { email, password });
      localStorage.setItem('token', JSON.stringify(res.data));
      onLogin(res.data.user);
    } catch (err) {
      alert(err.response?.data?.error || 'Error');
    }
  };

  return (
    <div className='p-4 flex flex-col items-center justify-center min-h-screen bg-gray-50'>
      <div className='bg-white shadow-lg p-6 rounded-xl w-full max-w-sm'>
        <h2 className='text-2xl font-semibold mb-4 text-center'>{isRegister ? 'Register' : 'Login'}</h2>
        <input placeholder='Email' value={email} onChange={e=>setEmail(e.target.value)} className='border p-2 mb-3 w-full rounded' />
        <input placeholder='Password' type='password' value={password} onChange={e=>setPassword(e.target.value)} className='border p-2 mb-3 w-full rounded' />
        {isRegister && <input placeholder='Name' value={name} onChange={e=>setName(e.target.value)} className='border p-2 mb-3 w-full rounded' />}
        <div className='flex justify-between'>
          <button onClick={submit} className='bg-blue-600 text-white px-4 py-2 rounded'>{isRegister ? 'Register' : 'Login'}</button>
          <button onClick={()=>setIsRegister(!isRegister)} className='text-blue-600 underline'>
            {isRegister ? 'Switch to login' : 'Create new account'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Projects({ user, onLogout }) {
  const [projects, setProjects] = useState([]);
  const [name, setName] = useState('');
  const [projectId, setProjectId] = useState(null);
  const [project, setProject] = useState(null);

  useEffect(() => {
    if (!user) return;
    const token = JSON.parse(localStorage.getItem('token'));
    axios.get(API + '/api/projects', { headers: { Authorization: 'Bearer ' + token.token } })
      .then(r => setProjects(r.data));

    socket.on('task:created', () => { if (project && project.boards) fetchProject(project.id); });
    socket.on('comment:created', () => { if (project) fetchProject(project.id); });
    socket.on('task:updated', () => { if (project) fetchProject(project.id); });
  }, [user]);

  const fetchProject = async (id) => {
    const token = JSON.parse(localStorage.getItem('token'));
    const res = await axios.get(API + '/api/projects/' + id, { headers: { Authorization: 'Bearer ' + token.token } });
    setProject(res.data);
  };

  const createProject = async () => {
    try {
      const token = JSON.parse(localStorage.getItem('token'));
      const res = await axios.post(API + '/api/projects', { name, description: '' }, { headers: { Authorization: 'Bearer ' + token.token } });

      // Create default board and list
      const boardRes = await axios.post(API + `/api/projects/${res.data.id}/boards`, { name: 'Main Board' }, { headers: { Authorization: 'Bearer ' + token.token } });
      await axios.post(API + `/api/boards/${boardRes.data.id}/lists`, { name: 'To Do' }, { headers: { Authorization: 'Bearer ' + token.token } });

      setProjects(prev => [...prev, res.data]);
      setName('');
      alert('Project created successfully with a default board and list!');
    } catch (err) {
      alert(err.response?.data?.error || 'Error creating project');
    }
  };

  async function openProject(id) {
    setProjectId(id);
    fetchProject(id);
    socket.emit('join', 'project_' + id);
  }

  if (!projectId) {
    return (
      <div className='p-6 bg-gray-50 min-h-screen'>
        <h2 className='text-2xl font-bold mb-4'>Your Projects</h2>
        <div className='mb-4'>
          <input
            className='border p-2 mr-2 rounded'
            placeholder='Enter new project name'
            value={name}
            onChange={e => setName(e.target.value)}
          />
          <button onClick={createProject} className='bg-green-600 text-white px-3 py-2 rounded'>Create Project</button>
        </div>
        {projects.length === 0 && <p className='text-gray-600'>No projects yet. Create one above!</p>}
        <ul>
          {projects.map(p => (
            <li key={p.id} className='mb-2'>
              <button onClick={() => openProject(p.id)} className='underline text-blue-600 hover:text-blue-800'>
                {p.name}
              </button>
            </li>
          ))}
        </ul>
        <button onClick={() => { localStorage.removeItem('token'); onLogout(); }} className='mt-6 text-red-600 underline'>
          Logout
        </button>
      </div>
    );
  }

  if (!project) return <div className='p-6'>Loading project...</div>;

  return (
    <div className='p-6 bg-gray-50 min-h-screen'>
      <h2 className='text-2xl font-bold mb-4'>{project.name}</h2>
      <div className='grid grid-cols-3 gap-4'>
        {project.boards.map(board => (
          <Board key={board.id} board={board} refresh={() => fetchProject(project.id)} />
        ))}
      </div>
      <button onClick={() => setProjectId(null)} className='mt-6 bg-gray-200 px-3 py-1 rounded hover:bg-gray-300'>Back</button>
    </div>
  );
}

function Board({ board, refresh }) {
  const [lists, setLists] = useState(board.lists || []);
  const [name, setName] = useState('');
  const token = JSON.parse(localStorage.getItem('token'));

  const createList = async () => {
    const res = await axios.post(API + '/api/boards/' + board.id + '/lists', { name }, { headers: { Authorization: 'Bearer ' + token.token } });
    setLists(prev => [...prev, res.data]);
    setName('');
    refresh();
  };

  return (
    <div className='bg-white p-3 rounded shadow'>
      <h3 className='font-bold text-lg mb-2'>{board.name}</h3>
      <ul>
        {lists.map(l => <li key={l.id}><TaskList list={l} refresh={refresh} /></li>)}
      </ul>
      <div className='mt-2'>
        <input value={name} onChange={e => setName(e.target.value)} className='border p-1 mr-1 rounded' placeholder='New list' />
        <button onClick={createList} className='px-2 py-1 bg-blue-600 text-white rounded'>Add</button>
      </div>
    </div>
  );
}

function TaskList({ list, refresh }) {
  const [tasks, setTasks] = useState(list.tasks || []);
  const [title, setTitle] = useState('');
  const token = JSON.parse(localStorage.getItem('token'));

  const addTask = async () => {
    const res = await axios.post(API + '/api/lists/' + list.id + '/tasks', { title, description: '' }, { headers: { Authorization: 'Bearer ' + token.token } });
    setTasks(prev => [...prev, res.data]);
    setTitle('');
    refresh();
  };

  return (
    <div className='border p-2 my-2 bg-gray-50 rounded'>
      <h4 className='font-semibold'>{list.name}</h4>
      <ul>
        {tasks.map(t => <li key={t.id}><TaskCard task={t} /></li>)}
      </ul>
      <div className='mt-2'>
        <input value={title} onChange={e => setTitle(e.target.value)} className='border p-1 mr-1 rounded' placeholder='Task title' />
        <button onClick={addTask} className='px-2 py-1 bg-green-600 text-white rounded'>Add Task</button>
      </div>
    </div>
  );
}

function TaskCard({ task }) {
  const [show, setShow] = useState(false);
  return (
    <div className='p-2 border my-1 rounded bg-white'>
      <div className='flex justify-between'>
        <div>{task.title}</div>
        <button onClick={() => setShow(!show)} className='text-sm text-blue-600 underline'>View</button>
      </div>
      {show && <TaskModal task={task} />}
    </div>
  );
}

function TaskModal({ task }) {
  const [comments, setComments] = useState(task.comments || []);
  const [text, setText] = useState('');
  const token = JSON.parse(localStorage.getItem('token'));

  const post = async () => {
    const res = await axios.post(API + '/api/tasks/' + task.id + '/comments', { content: text }, { headers: { Authorization: 'Bearer ' + token.token } });
    setComments(prev => [...prev, res.data]);
    setText('');
  };

  return (
    <div className='mt-2 p-2 bg-gray-100 rounded'>
      <h4 className='font-bold'>{task.title}</h4>
      <div className='mt-2'>
        <h5 className='font-semibold'>Comments</h5>
        <ul className='mb-2'>
          {comments.map(c => <li key={c.id}><strong>{c.authorId}</strong>: {c.content}</li>)}
        </ul>
        <div className='flex'>
          <input value={text} onChange={e => setText(e.target.value)} className='border p-1 mr-1 flex-grow rounded' placeholder='Write comment' />
          <button onClick={post} className='px-3 py-1 bg-blue-600 text-white rounded'>Post</button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const { user, setUser } = useAuth();
  if (!user) return <Login onLogin={(u)=>setUser(u)} />;
  return <Projects user={user} onLogout={()=>setUser(null)} />;
}
