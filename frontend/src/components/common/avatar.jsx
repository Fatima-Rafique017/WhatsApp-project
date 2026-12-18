
import React from "react";

const Avatar = ({ user, size = 45, onClick }) => {
  const name = user?.name || "User";
  const profilePicture = user?.profilePicture;

  return (
    <div
      onClick={onClick}
      style={{
        width: size,
        height: size,
        minWidth: size,
        borderRadius: "50%",
        overflow: "hidden",
        backgroundColor: "#dfe5e7",
        color: "#075e54",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: size / 2,
        fontWeight: "600",
        cursor: onClick ? "pointer" : "default"
      }}
    >
      {profilePicture ? (
        <img
          src={`http://localhost:5000/${profilePicture}`}
          alt={name}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover"
          }}
        />
      ) : (
        name.charAt(0).toUpperCase()
      )}
    </div>
  );
};

export default Avatar;
