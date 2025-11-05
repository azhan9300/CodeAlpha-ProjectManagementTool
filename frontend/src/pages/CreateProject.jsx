import React, { useState } from "react";

const CreateProject = () => {
  const [projectName, setProjectName] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    alert(`Project "${projectName}" created successfully!`);
    setProjectName("");
  };

  return (
    <div style={{ textAlign: "center", marginTop: "50px" }}>
      <h2>Create New Project</h2>
      <form onSubmit={handleSubmit}>
        <input
          type="text"
          value={projectName}
          onChange={(e) => setProjectName(e.target.value)}
          placeholder="Enter project name"
          style={{ padding: "8px", marginRight: "10px" }}
        />
        <button type="submit" style={{ padding: "8px 16px" }}>
          Create
        </button>
      </form>
      <button
        onClick={() => window.history.back()}
        style={{ marginTop: "20px", padding: "6px 12px" }}
      >
        Back
      </button>
    </div>
  );
};

export default CreateProject;
