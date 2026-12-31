//$Id$
package com.core.redmo.entity;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "Connections")
public class Connections {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "connection_id")
	private Long connectionId;

	@Column(name = "connection_name", unique = true)
	private String connectionName;

	@Column(name = "host", nullable = false)
	private String host;

	@Column(name = "port", nullable = false)
	private int port;

	@Column(name = "redis_username")
	private String redisUserName;

	@Column(name = "redis_password")
	@JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
	private String redisPassword;

	@Enumerated(EnumType.STRING)
	@Column(name = "connection_status")
	private ConnectionStatus connectionStatus = ConnectionStatus.DOWN;

	@Column(name = "created_on", updatable = false)
	private Long createdOn;

	@Column(name = "modified_on")
	private Long modifiedOn;

	@Column(name = "last_connected_on")
	private Long lastConnectedOn;

	@PrePersist
	void onCreate() {
		long now = System.currentTimeMillis();
		if (createdOn == null) {
			createdOn = now;
		}
		modifiedOn = now;
	}

	@PreUpdate
	void onUpdate() {
		modifiedOn = System.currentTimeMillis();
	}

	public Long getConnectionId() {
		return connectionId;
	}

	public void setConnectionId(Long connectionId) {
		this.connectionId = connectionId;
	}

	public String getConnectionName() {
		return connectionName;
	}

	public void setConnectionName(String connectionName) {
		this.connectionName = connectionName;
	}

	public String getHost() {
		return host;
	}

	public void setHost(String host) {
		this.host = host;
	}

	public int getPort() {
		return port;
	}

	public void setPort(int port) {
		this.port = port;
	}

	public String getRedisUserName() {
		return redisUserName;
	}

	public void setRedisUserName(String redisUserName) {
		this.redisUserName = redisUserName;
	}

	public String getRedisPassword() {
		return redisPassword;
	}

	public void setRedisPassword(String redisPassword) {
		this.redisPassword = redisPassword;
	}

	public Long getCreatedOn() {
		return createdOn;
	}

	public void setCreatedOn(Long createdOn) {
		this.createdOn = createdOn;
	}

	public Long getModifiedOn() {
		return modifiedOn;
	}

	public void setModifiedOn(Long modifiedOn) {
		this.modifiedOn = modifiedOn;
	}

	public Long getLastConnectedOn() {
		return lastConnectedOn;
	}

	public void setLastConnectedOn(Long lastConnectedOn) {
		this.lastConnectedOn = lastConnectedOn;
	}

	public ConnectionStatus getConnectionStatus() {
		return connectionStatus;
	}

	public void setConnectionStatus(ConnectionStatus connectionStatus) {
		this.connectionStatus = connectionStatus;
	}

}
